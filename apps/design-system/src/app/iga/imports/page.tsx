'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { DirectoryListPage, StatusChip, type Column } from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import { IMPORTS_HREF, IMPORT_SOURCES, IMPORT_SPECS, listImportJobs, type ImportJob, type ImportSource, type ImportType } from '@/data/import-jobs';
import { IMPORT_JOB_STATUS, ImportJobStatusChip } from '@/components/product/directory/ImportStatus';

const resultText = (j: ImportJob) =>
  j.result
    ? `${j.result.imported} imported${j.result.skipped ? ` · ${j.result.skipped} skipped` : ''}`
    : '—';

/**
 * Every CSV upload, newest first, whatever page it started from: identities, account links,
 * role assignments, technical roles and their entitlements. An upload waits here (checked in
 * the background, then for an administrator's review) until it is approved or discarded.
 *
 * There is no sidebar entry. Each page that imports links here from its Import menu and its
 * open-imports banner with `?from=`, which filters the list to that page's imports and points
 * the breadcrumb back to it; the Import Type filter can be cleared to see every import.
 *
 * The reader lives under Suspense: `useSearchParams` opts the route into client rendering, and
 * without a boundary Next fails the static build on this page.
 */
function ImportsPage() {
  const router = useRouter();
  const fromParam = useSearchParams().get('from');
  const from = fromParam && fromParam in IMPORT_SOURCES ? (fromParam as ImportSource) : undefined;
  useSetBreadcrumbs(from ? [{ label: IMPORT_SOURCES[from].label, href: IMPORT_SOURCES[from].href }, { label: 'Imports' }] : [{ label: 'Imports' }]);

  const [jobs, setJobs] = React.useState<ImportJob[] | null>(null);
  React.useEffect(() => {
    const tick = () => setJobs(listImportJobs());
    tick();
    // Background steps finish on their own; keep the statuses current while any is running.
    const timer = setInterval(tick, 2000);
    return () => clearInterval(timer);
  }, []);

  const columns: Column<ImportJob>[] = [
    {
      id: 'file',
      header: 'File',
      width: '22%',
      value: (j) => j.fileName,
      render: (j) => (
        <span className="block min-w-0">
          <span className="block truncate text-body-sm-medium text-text-primary">{j.fileName}</span>
          <span className="block truncate text-caption text-text-secondary">{j.id}</span>
        </span>
      ),
    },
    {
      id: 'type',
      header: 'Import Type',
      width: '22%',
      value: (j) => IMPORT_SPECS[j.type].label,
      render: (j) => <StatusChip intent="neutral" dot={false} label={IMPORT_SPECS[j.type].label} />,
    },
    { id: 'rows', header: 'Rows', width: '8%', align: 'right', value: (j) => j.rowCount },
    { id: 'status', header: 'Status', width: '14%', value: (j) => IMPORT_JOB_STATUS[j.status].label, render: (j) => <ImportJobStatusChip status={j.status} /> },
    { id: 'result', header: 'Result', width: '16%', value: resultText },
    { id: 'createdAt', header: 'Uploaded On', width: '18%', value: (j) => j.createdAt, render: (j) => formatDateTime(j.createdAt) },
  ];

  const statuses = Object.entries(IMPORT_JOB_STATUS).filter(([s]) => jobs?.some((j) => j.status === s));
  // Every type a page can import, so the filter reads the same before the first upload of one.
  const types = [...new Set(Object.values(IMPORT_SOURCES).flatMap((s) => s.types))] as ImportType[];

  return (
    <DirectoryListPage<ImportJob>
      // A different `from` is a different starting filter.
      key={from ?? 'all'}
      title="Imports"
      description="CSV uploads from across the directory. Each one is checked, then waits for your review before anything is added."
      searchPlaceholder="Search by file name e.g. new-joiners.csv"
      columns={columns}
      rows={jobs ?? []}
      layout="fixed"
      filterGroups={[
        { id: 'type', label: 'Import Type', options: types.map((t) => ({ id: t, label: IMPORT_SPECS[t].label })) },
        { id: 'status', label: 'Status', options: statuses.map(([id, s]) => ({ id, label: s.label })) },
      ]}
      defaultFilterSelection={from ? { type: IMPORT_SOURCES[from].types } : undefined}
      filterMatches={(j, sel) => (!sel.type?.length || sel.type.includes(j.type)) && (!sel.status?.length || sel.status.includes(j.status))}
      matches={(j, q) => j.fileName.toLowerCase().includes(q) || j.id.toLowerCase().includes(q)}
      onOpen={(id) => router.push(`${IMPORTS_HREF}/${id}`)}
      emptyTitle={jobs?.length ? 'No Imports Found' : 'No Imports Yet'}
      emptyMessage={
        jobs?.length
          ? 'No imports match your search or filters.'
          : 'Upload a CSV from the Import menu on Internal Identities, Technical Roles or Business Roles. It shows up here while it is checked and reviewed.'
      }
    />
  );
}

export default function ImportsRoute() {
  return (
    <React.Suspense fallback={null}>
      <ImportsPage />
    </React.Suspense>
  );
}
