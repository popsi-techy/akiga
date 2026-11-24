'use client';

import * as React from 'react';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import { Button, Dialog, JobProgress, type JobStatus } from '@ds/components';
import {
  REPORT_STATE,
  packagesForFramework,
  sealOutcome,
  type ComplianceClause,
  type ComplianceFramework,
  type SealedPackage,
} from '@/data/reports';
import { formatDate } from '@/lib/datetime';

/** The reporting windows a package can cover. Shared by every compliance framework page. */
export const PERIODS = [
  { value: 'last-30', label: 'Last 30 Days', from: '2026-08-17', to: '2026-09-16' },
  { value: 'last-month', label: 'Last Month', from: '2026-08-01', to: '2026-08-31' },
  { value: 'this-quarter', label: 'This Quarter', from: '2026-07-01', to: '2026-09-16' },
  { value: 'last-quarter', label: 'Last Quarter', from: '2026-04-01', to: '2026-06-30' },
  { value: 'ytd', label: 'Year to Date', from: '2026-01-01', to: '2026-09-16' },
];
export type Period = (typeof PERIODS)[number];
export const periodByValue = (value: string): Period => PERIODS.find((p) => p.value === value) ?? PERIODS[3];

/** How long a seal takes in this prototype. The real job takes minutes; this is compressed so a run can be watched. */
const SEAL_TOTAL_MS = 20000;

/** A deterministic stand-in for the digest the server would compute. */
export function fakeDigest(seed: string) {
  let h = 2166136261;
  let out = '';
  for (let round = 0; out.length < 64; round++) {
    for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ (seed.charCodeAt(i) + round), 16777619);
    out += (h >>> 0).toString(16).padStart(8, '0');
  }
  return out.slice(0, 64);
}

export interface SealJob {
  pkg: SealedPackage;
  status: JobStatus;
  progress: number;
  startedAt: number;
  remainingMs: number;
}

/**
 * The one seal that can run at a time for a framework, and the packages sealed (or stopped)
 * on this visit. Nothing is persisted: the prototype has no store for packages, so a reload
 * returns to the seed.
 */
export function useSealPackage(framework: ComplianceFramework, clauses: ComplianceClause[], period: Period) {
  const [job, setJob] = React.useState<SealJob | null>(null);
  const [sessionPackages, setSessionPackages] = React.useState<SealedPackage[]>([]);
  const [cancelOpen, setCancelOpen] = React.useState(false);
  const running = job?.status === 'running';

  // This visit's packages first, the live one carrying the job's status.
  const packages = [
    ...sessionPackages.map((p) => (job && p.id === job.pkg.id ? job.pkg : p)),
    ...packagesForFramework(framework.id),
  ];

  const start = () => {
    if (running) return;
    const startedAt = Date.now();
    const id = `PKG-${fakeDigest(framework.id + startedAt).slice(0, 8).toUpperCase()}-${fakeDigest(String(startedAt)).slice(0, 3).toUpperCase()}`;
    const pkg: SealedPackage = {
      id,
      frameworkId: framework.id,
      periodFrom: period.from,
      periodTo: period.to,
      sealedAt: new Date(startedAt).toISOString(),
      generatedBy: 'admin@acme.com',
      trigger: 'Manual',
      sha256: '',
      state: sealOutcome(clauses),
      status: 'sealing',
    };
    setSessionPackages((prev) => [pkg, ...prev]);
    setJob({ pkg, status: 'running', progress: 0, startedAt, remainingMs: SEAL_TOTAL_MS });
  };

  const cancel = () => {
    setCancelOpen(false);
    setJob((j) => {
      if (!j || j.status !== 'running') return j;
      const pkg = { ...j.pkg, status: 'canceled' as const };
      setSessionPackages((prev) => prev.map((p) => (p.id === pkg.id ? pkg : p)));
      return { ...j, pkg, status: 'canceled' };
    });
  };

  React.useEffect(() => {
    if (!running) return;
    const tick = globalThis.setInterval(() => {
      setJob((j) => {
        if (!j || j.status !== 'running') return j;
        const elapsed = Date.now() - j.startedAt;
        if (elapsed >= SEAL_TOTAL_MS) {
          const pkg: SealedPackage = {
            ...j.pkg,
            status: 'ready',
            sealedAt: new Date().toISOString(),
            sha256: fakeDigest(j.pkg.id + j.pkg.periodFrom + j.pkg.periodTo),
          };
          setSessionPackages((prev) => prev.map((p) => (p.id === pkg.id ? pkg : p)));
          return { ...j, pkg, status: 'succeeded', progress: 1, remainingMs: 0 };
        }
        return { ...j, progress: elapsed / SEAL_TOTAL_MS, remainingMs: SEAL_TOTAL_MS - elapsed };
      });
    }, 120);
    return () => clearInterval(tick);
  }, [running]);

  return {
    job,
    running,
    packages,
    start,
    cancel,
    dismiss: () => setJob(null),
    cancelOpen,
    askCancel: () => setCancelOpen(true),
    closeCancel: () => setCancelOpen(false),
  };
}

type SealState = ReturnType<typeof useSealPackage>;

/** The seal in progress (or just finished), for the DetailShell `notice` slot. */
export function SealProgress({
  seal,
  framework,
  stacked = false,
  bare = false,
  detail,
}: {
  seal: SealState;
  framework: ComplianceFramework;
  /** Narrow column layout, see JobProgress `stacked`. */
  stacked?: boolean;
  /** No frame of its own, see JobProgress `bare`. */
  bare?: boolean;
  /** A fact to lead the running line with, e.g. "5 reports". */
  detail?: string;
}) {
  const { job } = seal;
  if (!job) return null;
  return (
    <JobProgress
      status={job.status}
      stacked={stacked}
      bare={bare}
      icon={<Inventory2Outlined />}
      ariaLabel="Sealing progress"
      progress={job.progress}
      title={
        job.status === 'running'
          ? stacked
            ? 'Generating Package' // the period is already stated right above it
            : `Sealing ${framework.version} Package · ${formatDate(job.pkg.periodFrom)} – ${formatDate(job.pkg.periodTo)}`
          : job.status === 'succeeded'
            ? `Package Sealed (${job.pkg.id})`
            : 'Sealing Canceled'
      }
      meta={
        job.status === 'running'
          ? `${detail ? `${detail} · ` : ''}About ${Math.max(1, Math.ceil(job.remainingMs / 1000))} sec left`
          : job.status === 'succeeded'
            ? `Sealed as ${REPORT_STATE[job.pkg.state].label}`
            : `Stopped at ${Math.round(job.progress * 100)}%, nothing saved`
      }
      actions={
        job.status === 'running' ? (
          <Button size="sm" variant="secondary" fullWidth={bare} onClick={seal.askCancel}>
            Cancel
          </Button>
        ) : job.status === 'succeeded' ? (
          <Button size="sm" variant="secondary" fullWidth={bare} startIcon={<FileDownloadOutlined sx={{ fontSize: 16 }} />}>
            Download
          </Button>
        ) : undefined
      }
      onDismiss={seal.dismiss}
    />
  );
}

/** "Cancel Sealing?" — the evidence collected so far is lost, so it asks first. */
export function CancelSealDialog({ seal }: { seal: SealState }) {
  return (
    <Dialog
      open={seal.cancelOpen}
      onClose={seal.closeCancel}
      title="Cancel Sealing?"
      tone="danger"
      confirmLabel="Cancel Sealing"
      cancelLabel="Keep Sealing"
      onConfirm={seal.cancel}
    >
      The evidence collected so far is discarded and no package is produced. Package History keeps a record of the
      canceled run.
    </Dialog>
  );
}
