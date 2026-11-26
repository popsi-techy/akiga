'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { DirectoryListPage, type Column } from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import { IMPORT_SPECS, listImportJobs, type ImportJob } from '@/data/import-jobs';
import { IMPORT_JOB_STATUS, ImportJobStatusChip } from '@/components/product/directory/ImportStatus';

const resultText = (j: ImportJob) =>
  j.result
    ? `${j.result.imported} imported${j.result.skipped ? ` · ${j.result.skipped} skipped` : ''}`
    : '—';

/**
 * Every CSV upload, newest first. An upload waits here — checked in the background, then for
 * an administrator's review — until it is approved or discarded.
 */
export default function ImportsPage() {
  const router = useRouter();
  useSetBreadcrumbs([
    { label: 'Internal Identities', href: '/iga/directory/user-identities' },
    { label: 'Imports' },
  ]);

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
      width: '24%',
      value: (j) => j.fileName,
      render: (j) => (
        <span className="block min-w-0">
          <span className="block truncate text-body-sm-medium text-text-primary">{j.fileName}</span>
          <span className="block truncate text-caption text-text-secondary">{j.id}</span>
        </span>
      ),
    },
    { id: 'type', header: 'Import', width: '18%', value: (j) => IMPORT_SPECS[j.type].label },
    { id: 'rows', header: 'Rows', width: '8%', align: 'right', value: (j) => j.rowCount },
    { id: 'status', header: 'Status', width: '14%', value: (j) => IMPORT_JOB_STATUS[j.status].label, render: (j) => <ImportJobStatusChip status={j.status} /> },
    { id: 'result', header: 'Result', width: '18%', value: resultText },
    { id: 'createdAt', header: 'Uploaded On', width: '18%', value: (j) => j.createdAt, render: (j) => formatDateTime(j.createdAt) },
  ];

  const statuses = Object.entries(IMPORT_JOB_STATUS).filter(([s]) => jobs?.some((j) => j.status === s));

  return (
    <DirectoryListPage<ImportJob>
      title="Imports"
      description="CSV uploads to the directory. Each one is checked, then waits for your review before anything is added."
      searchPlaceholder="Search by file name"
      columns={columns}
      rows={jobs ?? []}
      layout="fixed"
      filterGroups={[{ id: 'status', label: 'Status', options: statuses.map(([id, s]) => ({ id, label: s.label })) }]}
      filterMatches={(j, sel) => !sel.status?.length || sel.status.includes(j.status)}
      matches={(j, q) => j.fileName.toLowerCase().includes(q) || j.id.toLowerCase().includes(q)}
      onOpen={(id) => router.push(`/iga/directory/imports/${id}`)}
      emptyTitle={jobs?.length ? 'No Imports Found' : 'No Imports Yet'}
      emptyMessage={
        jobs?.length
          ? 'No imports match your search.'
          : 'Upload a CSV from Add on Internal Identities. It shows up here while it is checked and reviewed.'
      }
    />
  );
}
