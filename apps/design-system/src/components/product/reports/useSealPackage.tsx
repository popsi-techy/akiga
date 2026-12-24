'use client';

import * as React from 'react';
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import ReplayRounded from '@mui/icons-material/ReplayRounded';
import { Button, Dialog, JobAction, JobProgress, formatPeriod, type JobStatus } from '@ds/components';
import {
  REPORT_STATE,
  packagedReports,
  packagesForFramework,
  sealOutcome,
  type ComplianceClause,
  type ComplianceFramework,
  type SealedPackage,
} from '@/data/reports';
import { formatDate } from '@/lib/datetime';

const isoDay = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Today, the last day a scope can reach. The report pages read the same date. */
export const TODAY = isoDay(new Date());

/**
 * The reporting windows a package can cover, worked out from today, so "Last Quarter" here is
 * the same quarter as on every report page. Shared by every compliance framework page.
 */
export const PERIODS = (() => {
  const now = new Date();
  const y = now.getFullYear();
  const m = now.getMonth();
  const q = Math.floor(m / 3);
  return [
    { value: 'last-30', label: 'Last 30 Days', from: isoDay(new Date(y, m, now.getDate() - 30)), to: TODAY },
    { value: 'last-month', label: 'Last Month', from: isoDay(new Date(y, m - 1, 1)), to: isoDay(new Date(y, m, 0)) },
    { value: 'this-quarter', label: 'This Quarter', from: isoDay(new Date(y, q * 3, 1)), to: TODAY },
    { value: 'last-quarter', label: 'Last Quarter', from: isoDay(new Date(y, (q - 1) * 3, 1)), to: isoDay(new Date(y, q * 3, 0)) },
    { value: 'ytd', label: 'Year to Date', from: isoDay(new Date(y, 0, 1)), to: TODAY },
  ];
})();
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
  /** Prototype: where a run that is meant to fail stops, 0 to 1. */
  failAt?: number;
}

/**
 * Prototype only: runs alternate between failing and succeeding, starting with a failure, so a
 * demo shows both endings and the retry between them.
 */
function useAlternatingOutcome() {
  const count = React.useRef(0);
  return () => count.current++ % 2 === 0;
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
  const nextFails = useAlternatingOutcome();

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
      // Prototype: the signed-in user.
      generatedBy: 'catherine.brown@acme.com',
      trigger: 'Manual',
      sha256: '',
      state: sealOutcome(clauses),
      status: 'sealing',
      reports: packagedReports(clauses),
    };
    setSessionPackages((prev) => [pkg, ...prev]);
    setJob({ pkg, status: 'running', progress: 0, startedAt, remainingMs: SEAL_TOTAL_MS, failAt: nextFails() ? 0.4 : undefined });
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
        if (j.failAt != null && elapsed / SEAL_TOTAL_MS >= j.failAt) {
          const pkg: SealedPackage = { ...j.pkg, status: 'failed' };
          setSessionPackages((prev) => prev.map((p) => (p.id === pkg.id ? pkg : p)));
          return { ...j, pkg, status: 'failed', progress: j.failAt, remainingMs: 0 };
        }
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
  onDownload,
  compact = false,
}: {
  seal: SealState;
  /** Short title: the period is already shown beside it. */
  compact?: boolean;
  /** Download the package once it is generated. */
  onDownload?: (packageId: string) => void;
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
  const pct = Math.round(job.progress * 100);
  const secLeft = `About ${Math.max(1, Math.ceil(job.remainingMs / 1000))} sec left`;

  // Framed: the file uploader's row. The title names the package, the line under it carries the
  // fact and the status word, and the actions are text links under that.
  if (!bare) {
    return (
      <JobProgress
        status={job.status}
        stacked={stacked}
        icon={<Inventory2Outlined />}
        ariaLabel="Generation progress"
        progress={job.progress}
        title={
          stacked || compact
            ? // The scope it was generated for, in brackets: the scope picker can move on afterwards.
              `Evidence Package (${formatPeriod(job.pkg.periodFrom, job.pkg.periodTo)})`
            : `${framework.version} Package · ${formatDate(job.pkg.periodFrom)} – ${formatDate(job.pkg.periodTo)}`
        }
        meta={
          job.status === 'running'
            ? `${detail ? `${detail} · ` : ''}Generating · ${secLeft}`
            : job.status === 'succeeded'
              ? job.pkg.id
              : job.status === 'failed'
                ? `A report could not be collected at ${pct}%. Nothing was saved.`
                : `Stopped at ${pct}%, nothing saved`
        }
        statusLabel={{ succeeded: 'Generated' }}
        actions={
          job.status === 'succeeded' ? (
            <JobAction onClick={() => onDownload?.(job.pkg.id)}>Download</JobAction>
          ) : job.status === 'failed' ? (
            <JobAction onClick={seal.start}>Try Again</JobAction>
          ) : undefined
        }
        onCancel={seal.askCancel}
        onDismiss={seal.dismiss}
      />
    );
  }

  return (
    <JobProgress
      status={job.status}
      stacked={stacked}
      bare={bare}
      icon={<Inventory2Outlined />}
      ariaLabel="Generation progress"
      progress={job.progress}
      title={
        job.status === 'running'
          ? 'Generating Package' // the period is already stated right above it
          : job.status === 'succeeded'
            ? `Package Generated (${job.pkg.id})`
            : job.status === 'failed'
              ? 'Generation Failed'
              : 'Generation Canceled'
      }
      meta={
        job.status === 'running'
          ? `${detail ? `${detail} · ` : ''}${secLeft}`
          : job.status === 'succeeded'
            ? `Generated as ${REPORT_STATE[job.pkg.state].label}`
            : job.status === 'failed'
              ? `A report could not be collected at ${pct}%. Nothing was saved.`
              : `Stopped at ${pct}%, nothing saved`
      }
      actions={
        job.status === 'running' ? (
          <Button size="sm" variant="secondary" fullWidth onClick={seal.askCancel}>
            Cancel
          </Button>
        ) : job.status === 'succeeded' ? (
          <Button
            size="sm"
            variant="secondary"
            fullWidth
            startIcon={<FileDownloadOutlined sx={{ fontSize: 16 }} />}
            onClick={() => onDownload?.(job.pkg.id)}
          >
            Download
          </Button>
        ) : job.status === 'failed' ? (
          <Button size="sm" variant="secondary" fullWidth startIcon={<ReplayRounded sx={{ fontSize: 16 }} />} onClick={seal.start}>
            Try Again
          </Button>
        ) : undefined
      }
      onDismiss={seal.dismiss}
    />
  );
}

// Downloads -------------------------------------------------------------------------------

/** How long a package download takes in this prototype. */
const DOWNLOAD_TOTAL_MS = 4500;

export interface DownloadJob {
  key: string;
  packageId: string;
  status: JobStatus;
  progress: number;
  startedAt: number;
  failAt?: number;
}

/**
 * Package downloads started on this visit: from Last Generated Package, Package History or a
 * just-generated package. Each runs on its own; a finished one stays until it is dismissed.
 */
export function useDownloads() {
  const [jobs, setJobs] = React.useState<DownloadJob[]>([]);
  const nextFails = useAlternatingOutcome();
  const anyRunning = jobs.some((j) => j.status === 'running');

  const start = (packageId: string) => {
    if (jobs.some((j) => j.packageId === packageId && j.status === 'running')) return;
    const startedAt = Date.now();
    const failAt = nextFails() ? 0.45 : undefined;
    setJobs((prev) => [
      { key: `${packageId}-${startedAt}`, packageId, status: 'running', progress: 0, startedAt, failAt },
      // A retry replaces the earlier result for the same package.
      ...prev.filter((j) => j.packageId !== packageId),
    ]);
  };

  React.useEffect(() => {
    if (!anyRunning) return;
    const tick = globalThis.setInterval(() => {
      setJobs((prev) =>
        prev.map((j): DownloadJob => {
          if (j.status !== 'running') return j;
          const progress = (Date.now() - j.startedAt) / DOWNLOAD_TOTAL_MS;
          if (j.failAt != null && progress >= j.failAt) return { ...j, status: 'failed', progress: j.failAt };
          if (progress >= 1) return { ...j, status: 'succeeded', progress: 1 };
          return { ...j, progress };
        }),
      );
    }, 120);
    return () => clearInterval(tick);
  }, [anyRunning]);

  return {
    jobs,
    start,
    dismiss: (key: string) => setJobs((prev) => prev.filter((j) => j.key !== key)),
    isDownloading: (packageId: string) => jobs.some((j) => j.packageId === packageId && j.status === 'running'),
  };
}

export type DownloadState = ReturnType<typeof useDownloads>;

/** One compact card per download, newest first: progress, then done or failed with a retry. */
export function DownloadList({ downloads, className = '' }: { downloads: DownloadState; className?: string }) {
  if (downloads.jobs.length === 0) return null;
  return (
    <ul className={['space-y-2', className].join(' ')} aria-label="Package Downloads">
      {downloads.jobs.map((j) => (
        <li key={j.key}>
          <JobProgress
            stacked
            status={j.status}
            progress={j.progress}
            icon={<FileDownloadOutlined />}
            ariaLabel={`Download progress for ${j.packageId}`}
            title={`${j.packageId}.zip`}
            meta={
              j.status === 'running'
                ? `Downloading · About ${Math.max(1, Math.ceil(((1 - j.progress) * DOWNLOAD_TOTAL_MS) / 1000))} sec left`
                : j.status === 'succeeded'
                  ? '4.2 MB'
                  : 'The connection was interrupted.'
            }
            statusLabel={{ succeeded: 'Downloaded' }}
            actions={j.status === 'failed' ? <JobAction onClick={() => downloads.start(j.packageId)}>Try Again</JobAction> : undefined}
            onDismiss={() => downloads.dismiss(j.key)}
          />
        </li>
      ))}
    </ul>
  );
}

/** "Cancel Generation?" — the evidence collected so far is lost, so it asks first. */
export function CancelSealDialog({ seal }: { seal: SealState }) {
  return (
    <Dialog
      open={seal.cancelOpen}
      onClose={seal.closeCancel}
      title="Cancel Generation?"
      tone="danger"
      confirmLabel="Cancel Generation"
      cancelLabel="Keep Generating"
      onConfirm={seal.cancel}
    >
      The evidence collected so far is discarded and no package is produced. Package History keeps a record of the
      canceled run.
    </Dialog>
  );
}
