/**
 * Workflow versions — each workflow keeps a numbered history. At most one version is Active (the
 * one new lifecycle events run); Drafts were saved but never activated; Inactive versions ran
 * before and were replaced. Seeded per workflow on first read, then kept in this browser.
 */
import type { AutomationWorkflow, WorkflowEvent, WorkflowNode } from './automation-types';
import { updateWorkflow } from './workflows';

export type WorkflowVersionStatus = 'active' | 'inactive' | 'draft';

export interface WorkflowVersion {
  id: string;
  workflowId: string;
  number: number;
  status: WorkflowVersionStatus;
  /** What changed in this version, in one line. */
  note: string;
  author: string;
  createdAt: string;
  updatedAt: string;
  /** When it last became Active. Set on Active and Inactive versions. */
  activatedAt?: string;
  /** The flow as saved in this version. */
  event: WorkflowEvent | null;
  root: WorkflowNode[];
}

const STORE_KEY = 'iga.workflow-versions.v1';
const hasWindow = () => typeof window !== 'undefined';
const DAY = 24 * 60 * 60 * 1000;

type Store = Record<string, WorkflowVersion[]>;

const SEED: { status: WorkflowVersionStatus; note: string; author: string; ageDays: number }[] = [
  { status: 'inactive', note: 'First release of the workflow.', author: 'Aman Kumar', ageDays: 60 },
  { status: 'inactive', note: 'Added the wait for the Okta user before assigning access.', author: 'Priya Sharma', ageDays: 58 },
  { status: 'active', note: 'Assigns access through birthright policies instead of individual items.', author: 'Aman Kumar', ageDays: 57 },
  { status: 'draft', note: 'Sends the welcome email one day later.', author: 'Priya Sharma', ageDays: 5 },
  { status: 'draft', note: 'Adds a manager notification after access is assigned.', author: 'Aman Kumar', ageDays: 1 },
];

/** The seeded history: the current flow is the Active version; a draft workflow has none Active. */
function seedFor(wf: AutomationWorkflow): WorkflowVersion[] {
  const base = Date.parse(wf.updatedAt) || Date.now();
  return SEED.map((s, i) => {
    const at = new Date(base - s.ageDays * DAY).toISOString();
    const status: WorkflowVersionStatus = wf.status !== 'active' && s.status === 'active' ? 'inactive' : s.status;
    return {
      id: `${wf.id}-v${i + 1}`,
      workflowId: wf.id,
      number: i + 1,
      status,
      note: s.note,
      author: s.author,
      createdAt: at,
      updatedAt: s.status === 'active' ? wf.updatedAt : at,
      activatedAt: s.status === 'draft' ? undefined : at,
      event: structuredClone(wf.event),
      root: structuredClone(wf.root),
    };
  });
}

function read(): Store {
  if (!hasWindow()) return {};
  try {
    return (JSON.parse(window.localStorage.getItem(STORE_KEY) ?? '{}') as Store) ?? {};
  } catch {
    return {};
  }
}

function write(store: Store) {
  if (hasWindow()) window.localStorage.setItem(STORE_KEY, JSON.stringify(store));
}

/** Every version of a workflow, newest first. */
export function listWorkflowVersions(wf: AutomationWorkflow): WorkflowVersion[] {
  const store = read();
  if (!store[wf.id]) {
    store[wf.id] = seedFor(wf);
    write(store);
  }
  return [...store[wf.id]].sort((a, b) => b.number - a.number);
}

/**
 * Make a version the one that runs. The version Active before it becomes Inactive, and the
 * workflow takes the version's flow and turns Active.
 */
export function activateWorkflowVersion(wf: AutomationWorkflow, versionId: string): { workflow: AutomationWorkflow; versions: WorkflowVersion[] } {
  const store = read();
  const now = new Date().toISOString();
  const list = (store[wf.id] ?? seedFor(wf)).map((v) =>
    v.id === versionId
      ? { ...v, status: 'active' as const, activatedAt: now, updatedAt: now }
      : v.status === 'active'
        ? { ...v, status: 'inactive' as const, updatedAt: now }
        : v,
  );
  store[wf.id] = list;
  write(store);
  const chosen = list.find((v) => v.id === versionId)!;
  const workflow = updateWorkflow({ ...wf, status: 'active', event: structuredClone(chosen.event), root: structuredClone(chosen.root) });
  return { workflow, versions: [...list].sort((a, b) => b.number - a.number) };
}

/** Remove a version that is not Active. */
export function deleteWorkflowVersion(wf: AutomationWorkflow, versionId: string): WorkflowVersion[] {
  const store = read();
  store[wf.id] = (store[wf.id] ?? seedFor(wf)).filter((v) => v.id !== versionId || v.status === 'active');
  write(store);
  return [...store[wf.id]].sort((a, b) => b.number - a.number);
}
