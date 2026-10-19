/**
 * Sync preview — what a reconciliation run *would* do, before it does it.
 *
 * A first sync against a trading platform is not the moment to discover that the records
 * path was wrong or that half the accounts match nobody. A preview runs the same fetch and
 * correlation, changes nothing, and shows the result; a person commits it or walks away.
 * A scope (the first N records) keeps a first live run small.
 *
 * The application is simulated, deterministically per application, so the same preview
 * reads the same on every open. Committed runs are kept in localStorage and lead the sync
 * history (`committedSyncRuns`).
 */
import { listConnectionEvents, type EventKind } from './connection-events';
import { correlationRuleFor } from './identity-correlation';
import type { ObjectSyncRun, ObjectTypeDef, ObjectTypeId } from './reconciliation';

export interface SyncScope {
  /** Null reads everything; a number stops after that many records per resource. */
  limit: number | null;
}

export interface ResourcePreview {
  type: ObjectTypeId;
  label: string;
  noun: string;
  /** Records the application holds. */
  inApplication: number;
  /** Records this run reads — the scope's share of the above. */
  read: number;
  added: number;
  updated: number;
  /** In IGA, gone from the application: their access would be revoked. */
  removed: number;
  /** IGA's total after the run. */
  totalAfter: number;
}

export interface SyncPreview {
  at: string;
  scope: SyncScope;
  resources: ResourcePreview[];
  /** How the accounts read would correlate to identities. */
  /** The Correlation tab's three buckets; null when no accounts are read. `ruled` is false when
   *  no correlation rule exists yet — then nothing is linked on import. */
  correlation: { linked: number; needsReview: number; noMatch: number; ruled: boolean } | null;
}

const FETCH_FOR: Partial<Record<ObjectTypeId, EventKind>> = {
  accounts: 'accounts-fetch',
  entitlements: 'entitlements-fetch',
};

/**
 * Whether a resource can be read now. A REST connector needs a running fetch for it;
 * an application without connection events (SCIM, a catalogued connector) is trusted.
 */
export function resourceSyncable(applicationId: string, type: ObjectTypeId): { ok: boolean; reason?: string } {
  const events = listConnectionEvents(applicationId);
  if (events.length === 0) return { ok: true };
  const kind = FETCH_FOR[type];
  if (!kind) return { ok: true };
  const fetches = events.filter((e) => e.kind === kind);
  if (fetches.length === 0) return { ok: false, reason: 'Add its fetch API call in Configure › Manage connections first.' };
  if (!fetches.some((e) => e.enabled)) return { ok: false, reason: 'Its fetch API call is excluded from sync.' };
  return { ok: true };
}

const hash = (s: string) => [...s].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);
const pick = (seed: string, lo: number, hi: number) => lo + (hash(seed) % (hi - lo + 1));

/** The application's own count of a resource; a simulated figure for a first sync. */
function inApplicationCount(applicationId: string, type: ObjectTypeId, current: number): number {
  if (type === 'accounts' || type === 'entitlements') {
    const configured = listConnectionEvents(applicationId).some((e) => e.kind === FETCH_FOR[type] && e.enabled);
    if (configured && current === 0) return type === 'accounts' ? 1240 : 214;
  }
  return Math.max(current, current + pick(`${applicationId}:${type}:drift`, 0, Math.max(2, Math.round(current * 0.04))));
}

export function previewSync(
  applicationId: string,
  types: { def: ObjectTypeDef; current: number }[],
  scope: SyncScope,
): SyncPreview {
  const resources = types.map(({ def, current }) => {
    const inApplication = inApplicationCount(applicationId, def.id, current);
    const read = scope.limit == null ? inApplication : Math.min(scope.limit, inApplication);
    const share = inApplication === 0 ? 0 : read / inApplication;
    const added = Math.round(Math.max(0, inApplication - current) * share);
    const updated = current === 0 ? 0 : Math.round(pick(`${applicationId}:${def.id}:upd`, 0, Math.max(1, Math.round(current * 0.06))) * share);
    // A scoped run has not read the whole application, so it cannot know what is gone.
    const removed =
      scope.limit != null || current === 0 ? 0 : pick(`${applicationId}:${def.id}:rem`, 0, Math.max(1, Math.round(current * 0.02)));
    return {
      type: def.id,
      label: def.label,
      noun: def.noun,
      inApplication,
      read,
      added,
      updated,
      removed,
      totalAfter: current + added - removed,
    };
  });
  const accounts = resources.find((r) => r.type === 'accounts');
  const correlation = accounts
    ? (() => {
        const unmatched = Math.round(accounts.read * (pick(`${applicationId}:unmatched`, 25, 45) / 1000));
        const needsReview = Math.round(unmatched * 0.6);
        const ruled = correlationRuleFor(applicationId) != null;
        // Without a rule nothing is matched: every account arrives unlinked.
        return ruled
          ? { linked: accounts.read - unmatched, needsReview, noMatch: unmatched - needsReview, ruled }
          : { linked: 0, needsReview: 0, noMatch: accounts.read, ruled };
      })()
    : null;
  return { at: new Date().toISOString(), scope, resources, correlation };
}

/* ------------------------------------------------------------ committed runs */

const STORE_KEY = 'iga.committedSyncs.v1';
const hasWindow = () => typeof window !== 'undefined';

function readStore(): Record<string, ObjectSyncRun[]> {
  if (!hasWindow()) return {};
  try {
    return JSON.parse(window.localStorage.getItem(STORE_KEY) ?? '{}') as Record<string, ObjectSyncRun[]>;
  } catch {
    return {};
  }
}

/** Runs a person committed from a preview, newest first. */
export function committedSyncRuns(applicationId: string): ObjectSyncRun[] {
  return readStore()[applicationId] ?? [];
}

/**
 * Entitlements a committed sync already counted, for an application whose catalogue
 * is still empty. The run records how many came in; these rows are that count, with
 * stable ids, so Baseline Access can list them.
 */
const IMPORTED_ENTITLEMENTS: readonly [string, string, number][] = [
  ['Standard User', 'Day-to-day access for people at this application.', 12],
  ['Read Access', 'View records. Cannot change them.', 8],
  ['Admin', 'Full administration of this application.', 72],
  ['Help Desk', 'Reset access and look up accounts.', 28],
  ['Billing Admin', 'Manage subscription and invoices.', 40],
  ['Auditor', 'Read-only access for a review.', 18],
  ['Group Manager', 'Create and manage groups.', 36],
  ['Developer', 'Build and deploy against this application.', 32],
];

export interface ImportedEntitlement {
  id: string;
  name: string;
  description: string;
  risk: number;
}

export function importedEntitlements(applicationId: string): ImportedEntitlement[] {
  const runs = committedSyncRuns(applicationId);
  let total = 0;
  for (const run of runs) {
    if (run.outcome !== 'success') continue;
    const change = run.changes.find((c) => c.type === 'entitlements');
    if (!change) continue;
    total = change.delta.total;
    break;
  }
  if (total <= 0) return [];
  const pool = IMPORTED_ENTITLEMENTS.length;
  return Array.from({ length: total }, (_, i) => {
    const [name, description, risk] = IMPORTED_ENTITLEMENTS[i % pool];
    const cycle = Math.floor(i / pool);
    return {
      id: `${applicationId}-synced-ent-${i + 1}`,
      name: cycle === 0 ? name : `${name} ${cycle + 1}`,
      description,
      risk,
    };
  });
}

/** Records the previewed changes as real runs — one per resource, as every run is. */
export function commitSync(applicationId: string, preview: SyncPreview): ObjectSyncRun[] {
  const at = new Date().toISOString();
  const runs: ObjectSyncRun[] = preview.resources.map((r, i) => ({
    id: `${applicationId}-commit-${Date.now().toString(36)}-${i}`,
    at,
    trigger: 'manual',
    event: `${r.label.replace(/s$/, '')} Fetch`,
    outcome: 'success',
    changes: [
      {
        type: r.type,
        delta: {
          total: r.totalAfter,
          added: r.added,
          removed: r.removed,
          addedItems: [],
          removedItems: [],
          unchangedItems: [],
        },
      },
    ],
  }));
  if (hasWindow()) {
    const all = readStore();
    all[applicationId] = [...runs, ...(all[applicationId] ?? [])];
    window.localStorage.setItem(STORE_KEY, JSON.stringify(all));
  }
  return runs;
}

/* ─────────────────────────── CSV upload (demo) ─────────────────────────── */

const CSV_COUNT_KEY = 'iga.csvUploads.v1';

/** The upload's result, for the toast. */
export interface CsvUploadResult {
  outcome: 'success' | 'failed';
  added: number;
  removed: number;
  /** Why a failed upload was rejected — nothing was imported. */
  reason?: string;
}

/**
 * Records a CSV upload as a run in the history — a stand-in for parsing a real file, since
 * this is a prototype. Uploads alternate: the first succeeds and moves the totals, the next
 * fails and imports nothing, so both outcomes can be shown. Each resource gets its own run
 * row, as a connector sync does, with the change it made (none when it failed).
 */
export function commitCsvUpload(
  applicationId: string,
  types: { def: ObjectTypeDef; current: number }[],
): CsvUploadResult {
  const counts: Record<string, number> = hasWindow()
    ? (() => {
        try {
          return JSON.parse(window.localStorage.getItem(CSV_COUNT_KEY) ?? '{}') as Record<string, number>;
        } catch {
          return {};
        }
      })()
    : {};
  const n = counts[applicationId] ?? 0;
  const outcome: CsvUploadResult['outcome'] = n % 2 === 0 ? 'success' : 'failed';
  const reason = outcome === 'failed' ? 'Row 14 has no email, and the email column is required. Nothing was imported.' : undefined;
  const at = new Date().toISOString();
  let added = 0;
  let removed = 0;
  const runs: ObjectSyncRun[] = types.map(({ def, current }, i) => {
    const a =
      outcome === 'failed'
        ? 0
        : current === 0
          ? def.id === 'accounts' ? 64 : 6
          : pick(`${applicationId}:csv:${n}:${def.id}:add`, 1, Math.max(3, Math.round(current * 0.08)));
    const r =
      outcome === 'failed' || current === 0
        ? 0
        : pick(`${applicationId}:csv:${n}:${def.id}:rem`, 0, Math.max(1, Math.round(current * 0.03)));
    added += a;
    removed += r;
    return {
      id: `${applicationId}-commit-csv-${Date.now().toString(36)}-${i}`,
      at,
      trigger: 'manual',
      event: `${def.label.replace(/s$/, '')} CSV upload`,
      outcome,
      ...(reason ? { reason } : {}),
      changes: [
        {
          type: def.id,
          delta: { total: current + a - r, added: a, removed: r, addedItems: [], removedItems: [], unchangedItems: [] },
        },
      ],
    };
  });
  if (hasWindow()) {
    const all = readStore();
    all[applicationId] = [...runs, ...(all[applicationId] ?? [])];
    window.localStorage.setItem(STORE_KEY, JSON.stringify(all));
    window.localStorage.setItem(CSV_COUNT_KEY, JSON.stringify({ ...counts, [applicationId]: n + 1 }));
  }
  return outcome === 'success'
    ? { outcome, added, removed }
    : { outcome, added: 0, removed: 0, reason };
}
