'use client';

import * as React from 'react';
import { useParams, useRouter } from 'next/navigation';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import { Button, Card, DataTable, Dialog, InfoBanner, Input, Meter, QuickFilter, Select, StatusChip, useToast, type Column } from '@ds/components';
import { DetailNotFound, DetailShell, DetailShellSkeleton } from '@/components/product/directory';
import { CHECKED_STATUS, ImportJobStatusChip } from '@/components/product/directory/ImportStatus';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import {
  IMPORT_SOURCES,
  IMPORT_SPECS,
  importResultsCsv,
  importsHref,
  sourceOf,
  approveImportJob,
  checkImportRows,
  discardImportJob,
  getImportJob,
  importProgress,
  readCsv,
  setImportMapping,
  unmappedRequired,
  type CheckedRow,
  type CheckedStatus,
  type ImportField,
  type ImportJob,
} from '@/data/import-jobs';

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

/**
 * One CSV import, at full width: while it is checked, the progress; once checked, the column
 * mapping and every row with what approving it will do; after approval, the import's progress
 * and then its result. Nothing reaches the directory until an administrator approves here.
 */
export default function ImportJobPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [job, setJob] = React.useState<ImportJob | null | undefined>(undefined);
  const [now, setNow] = React.useState(() => Date.now());
  const [confirm, setConfirm] = React.useState<'approve' | 'discard' | null>(null);

  React.useEffect(() => setJob(getImportJob(id) ?? null), [id]);
  const running = job?.status === 'checking' || job?.status === 'importing';
  React.useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => {
      setNow(Date.now());
      setJob(getImportJob(id) ?? null);
    }, 500);
    return () => clearInterval(timer);
  }, [id, running]);

  // Back the way the import came: the page it started from, then that page's imports.
  const source = IMPORT_SOURCES[sourceOf(job ?? {})];
  const LIST_HREF = importsHref(sourceOf(job ?? {}));
  useSetBreadcrumbs([
    { label: source.label, href: source.href },
    { label: 'Imports', href: LIST_HREF },
    { label: job?.fileName ?? 'Import' },
  ]);

  const rows = React.useMemo<CheckedRow[]>(() => {
    if (!job) return [];
    if (job.approvedRows) return job.approvedRows;
    return job.status === 'review' || job.status === 'discarded' ? checkImportRows(job) : [];
  }, [job]);

  if (job === undefined) return <DetailShellSkeleton />;
  if (job === null) return <DetailNotFound title="Import Not Found" backHref={LIST_HREF} backLabel="Back to Imports" />;

  const spec = IMPORT_SPECS[job.type];
  const missing = unmappedRequired(job.type, job.mapping);
  const counts = { ready: 0, warning: 0, skipped: 0 } as Record<CheckedStatus, number>;
  rows.forEach((r) => counts[r.status]++);
  const importable = counts.ready + counts.warning;

  const approve = () => {
    approveImportJob(job.id);
    setJob(getImportJob(job.id) ?? null);
    setConfirm(null);
    toast.success(`Importing ${plural(importable, spec.noun, spec.nounPlural)}. They appear in the directory when it finishes.`);
  };
  // Every row with what happened to it and why, to fix the skipped rows and upload them again.
  const downloadResults = () => {
    const url = URL.createObjectURL(new Blob([importResultsCsv(job, rows)], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${job.fileName.replace(/\.csv$/i, '')}-results.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };
  const resultsButton = rows.length ? (
    <Button variant="secondary" startIcon={<FileDownloadOutlined />} onClick={downloadResults}>
      Download Results
    </Button>
  ) : null;
  const discard = () => {
    discardImportJob(job.id);
    setConfirm(null);
    toast.success(`${job.fileName} is discarded. Nothing was imported.`);
    router.push(LIST_HREF);
  };

  const actions =
    job.status === 'review' ? (
      <>
        {resultsButton}
        <Button variant="secondary" onClick={() => setConfirm('discard')}>
          Discard Import
        </Button>
        <Button onClick={() => setConfirm('approve')} disabled={missing.length > 0 || importable === 0}>
          Approve and Import {importable ? plural(importable, 'Row', 'Rows') : ''}
        </Button>
      </>
    ) : job.status === 'checking' ? (
      <Button variant="secondary" onClick={() => setConfirm('discard')}>
        Cancel Import
      </Button>
    ) : job.status === 'completed' ? (
      <>
        {resultsButton}
        <Button variant="secondary" onClick={() => router.push(source.href)}>
          Go to {source.label}
        </Button>
      </>
    ) : resultsButton ?? undefined;

  return (
    <DetailShell
      title={job.fileName}
      idText={job.id}
      chips={<ImportJobStatusChip status={job.status} />}
      description={`${spec.label} · ${plural(job.rowCount, 'row', 'rows')} · Uploaded ${formatDateTime(job.createdAt)}`}
      actions={actions}
    >
      <div className="space-y-6">
        {job.status === 'checking' ? (
          <Progress
            title="Checking the file"
            description={`Matching ${plural(job.rowCount, 'row', 'rows')} against the directory. You can leave this page — the import waits here for your review.`}
            value={importProgress(job, now)}
          />
        ) : null}

        {job.status === 'importing' ? (
          <Progress
            title={`Importing ${plural(importable, spec.noun, spec.nounPlural)}`}
            description="Approved. The rows are added in the background and appear in the directory when this finishes."
            value={importProgress(job, now)}
          />
        ) : null}

        {job.status === 'completed' && job.result ? (
          <InfoBanner
            tone="success"
            title={`${plural(job.result.imported, spec.noun, spec.nounPlural)} imported`}
            description={
              `Finished ${job.completedAt ? formatDateTime(job.completedAt) : ''}.` +
              (job.result.skipped ? ` ${plural(job.result.skipped, 'row was', 'rows were')} skipped, listed below with the reason.` : '')
            }
          />
        ) : null}

        {job.status === 'discarded' ? (
          <InfoBanner
            tone="info"
            title="This import was discarded"
            description={`Discarded ${job.discardedAt ? formatDateTime(job.discardedAt) : ''}. Nothing from the file was added.`}
          />
        ) : null}

        {job.status === 'review' ? (
          <MappingSection
            job={job}
            fields={spec.fields}
            missing={missing}
            onChange={(field, header) => setJob(setImportMapping(job.id, { ...job.mapping, [field]: header }) ?? null)}
          />
        ) : null}

        {rows.length > 0 && (job.status !== 'review' || missing.length === 0) ? (
          <RowsSection
            rows={rows}
            columns={spec.reviewColumns}
            counts={counts}
            caption={
              job.status === 'review'
                ? `What approving does to each row. Ready rows are imported as shown; skipped rows are left out.`
                : 'Each row as it was checked when the import was approved.'
            }
          />
        ) : null}
      </div>

      <Dialog
        open={confirm === 'approve'}
        onClose={() => setConfirm(null)}
        title={`Import ${plural(importable, spec.noun, spec.nounPlural)}?`}
        confirmLabel="Approve and Import"
        onConfirm={approve}
      >
        <p className="text-body-sm text-text-secondary">
          {counts.skipped ? `${plural(counts.skipped, 'row is', 'rows are')} skipped. ` : ''}
          {counts.warning ? `${plural(counts.warning, 'row is', 'rows are')} imported with a warning. ` : ''}
          The import runs in the background, and the records appear when it finishes.
        </p>
      </Dialog>
      <Dialog
        open={confirm === 'discard'}
        onClose={() => setConfirm(null)}
        title="Discard this import?"
        tone="danger"
        confirmLabel="Discard Import"
        onConfirm={discard}
      >
        <p className="text-body-sm text-text-secondary">Nothing from {job.fileName} is added. To import it later, upload the file again.</p>
      </Dialog>
    </DetailShell>
  );
}

function Progress({ title, description, value }: { title: string; description: string; value: number }) {
  return (
    <Card>
      <div className="space-y-3" role="status" aria-live="polite">
        <div>
          <p className="text-body-medium text-text-primary">{title}</p>
          <p className="text-body-sm text-text-secondary">{description}</p>
        </div>
        <Meter value={Math.round(value * 100)} max={100} valueLabel={`${Math.round(value * 100)}%`} />
      </div>
    </Card>
  );
}

interface MappingRow {
  id: string;
  field: ImportField;
  header: string;
  sample: string;
}

function MappingSection({
  job,
  fields,
  missing,
  onChange,
}: {
  job: ImportJob;
  fields: ImportField[];
  missing: ImportField[];
  onChange: (field: string, header: string) => void;
}) {
  const { headers, rows } = readCsv(job.csv);
  const options = [{ value: '', label: 'Not Mapped' }, ...headers.map((h) => ({ value: h, label: h }))];
  // Each column feeds one field, so a column already mapped elsewhere is not offered again.
  const taken = new Set(Object.values(job.mapping).filter(Boolean));
  const mapped = fields.filter((f) => job.mapping[f.key]).length;
  const sampleOf = (header: string) => {
    const ix = headers.indexOf(header);
    return ix < 0 ? '' : rows.map((r) => r[ix]?.trim()).find(Boolean) ?? '';
  };
  const mappingRows: MappingRow[] = fields.map((f) => ({ id: f.key, field: f, header: job.mapping[f.key] ?? '', sample: sampleOf(job.mapping[f.key] ?? '') }));

  const columns: Column<MappingRow>[] = [
    {
      id: 'field',
      header: 'IGA Field',
      width: '30%',
      render: (r) => (
        <span className="flex items-center gap-2">
          <span className="text-body-sm-medium text-text-primary">{r.field.label}</span>
          {r.field.required ? <StatusChip intent={r.header ? 'neutral' : 'danger'} label="Required" /> : null}
        </span>
      ),
    },
    {
      id: 'column',
      header: 'CSV Column',
      width: '34%',
      render: (r) => (
        <Select
          size="sm"
          fullWidth
          ariaLabel={`CSV column for ${r.field.label}`}
          options={options.map((o) => ({ ...o, disabled: Boolean(o.value) && o.value !== r.header && taken.has(o.value) }))}
          value={r.header}
          placeholder="Not Mapped"
          onChange={(v) => onChange(r.field.key, v)}
        />
      ),
    },
    {
      id: 'sample',
      header: 'Sample Value',
      width: '36%',
      render: (r) => <span className="truncate text-body-sm text-text-secondary">{r.header ? r.sample || 'Empty in every row' : '—'}</span>,
    },
  ];

  return (
    <section aria-labelledby="mapping-heading">
      <div className="mb-3">
        <h2 id="mapping-heading" className="text-h5 text-text-primary">
          Column Mapping
        </h2>
        <p className="text-body-sm text-text-secondary">
          {mapped} of {fields.length} fields mapped from the file&rsquo;s {headers.length} columns. Columns with matching names are mapped for you.
        </p>
      </div>
      {missing.length ? (
        <div className="mb-3">
          <InfoBanner
            tone="danger"
            title={`Map ${missing.map((f) => f.label).join(', ')} to check the rows`}
            description="Each required field needs a column from the file before anything can be imported."
          />
        </div>
      ) : null}
      <DataTable<MappingRow> layout="fixed" columns={columns} rows={mappingRows} paginated={false} />
    </section>
  );
}

function RowsSection({
  rows,
  columns: headers,
  counts,
  caption,
}: {
  rows: CheckedRow[];
  columns: string[];
  counts: Record<CheckedStatus, number>;
  caption: string;
}) {
  const [query, setQuery] = React.useState('');
  const [filter, setFilter] = React.useState<CheckedStatus | null>(null);
  const q = query.trim().toLowerCase();
  const shown = rows.filter(
    (r) => (!filter || r.status === filter) && (!q || r.cells.some((c) => c.toLowerCase().includes(q)) || (r.reason ?? '').toLowerCase().includes(q)),
  );

  const share = Math.floor(66 / headers.length);
  const columns: Column<CheckedRow>[] = [
    { id: 'line', header: 'Line', width: '6%', align: 'right', value: (r) => r.line },
    ...headers.map<Column<CheckedRow>>((h, i) => ({ id: `c${i}`, header: h, width: `${share}%`, value: (r) => r.cells[i] ?? '' })),
    {
      id: 'result',
      header: 'Result',
      width: `${100 - 6 - share * headers.length}%`,
      wrap: true,
      value: (r) => CHECKED_STATUS[r.status].label,
      render: (r) => (
        <span className="flex flex-col items-start gap-1 py-1">
          <StatusChip intent={CHECKED_STATUS[r.status].intent} label={CHECKED_STATUS[r.status].label} />
          {r.reason ? <span className="text-caption text-text-secondary">{r.reason}</span> : null}
        </span>
      ),
    },
  ];

  return (
    <section aria-labelledby="rows-heading">
      <div className="mb-3">
        <h2 id="rows-heading" className="text-h5 text-text-primary">
          Rows
        </h2>
        <p className="text-body-sm text-text-secondary">{caption}</p>
      </div>
      <div className="mb-3 flex flex-wrap items-center gap-3">
        <div className="w-72">
          <Input
            placeholder="Search rows"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            aria-label="Search rows"
          />
        </div>
        <QuickFilter<CheckedStatus>
          ariaLabel="Filter rows by result"
          value={filter}
          onChange={setFilter}
          clearable
          options={(Object.keys(CHECKED_STATUS) as CheckedStatus[])
            .filter((s) => counts[s] > 0)
            .map((s) => ({ value: s, label: CHECKED_STATUS[s].label, count: counts[s] }))}
        />
      </div>
      <DataTable<CheckedRow>
        layout="fixed"
        columns={columns}
        rows={shown}
        defaultRowsPerPage={25}
        emptyTitle="No Rows Found"
        emptyMessage="No rows match your search or filter."
      />
    </section>
  );
}
