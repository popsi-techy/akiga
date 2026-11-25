'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import { Button, DataTable, Drawer, Input } from '@ds/components';
import type { OperationalReport } from '@/data/reports';
import { buildRegister } from '@/data/report-registers';
import { registerColumns } from './RegisterView';

/**
 * A report's rows, read beside the page that cites it: the same columns as the report's own
 * page, searchable, read-only. The full page (filters, export, schedules) is one step away in
 * the footer, in a new tab so this page stays where it is.
 */
export function ReportPreviewDrawer({
  report,
  reportId,
  onClose,
}: {
  report: OperationalReport | null;
  /** The ID the framework cites it by, e.g. E02. */
  reportId?: string;
  onClose: () => void;
}) {
  const [query, setQuery] = React.useState('');
  const [data, setData] = React.useState<ReturnType<typeof buildRegister> | null>(null);
  React.useEffect(() => {
    setQuery('');
    setData(report ? buildRegister(report.id) : null);
  }, [report]);

  const q = query.trim().toLowerCase();
  const rows = (data?.rows ?? []).filter((r) => !q || Object.values(r).some((v) => String(v).toLowerCase().includes(q)));

  return (
    <Drawer
      open={report !== null}
      onClose={onClose}
      width={960}
      icon={<DescriptionOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      title={report?.name ?? ''}
      subtitle={[reportId ? `Report ID: ${reportId}` : null, data ? `${data.rows.length} ${data.rows.length === 1 ? 'row' : 'rows'}` : null]
        .filter(Boolean)
        .join(' · ')}
      disablePadding
      footer={
        report ? (
          <>
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
            {report.href ? (
              <Button
                variant="secondary"
                endIcon={<OpenInNewOutlined sx={{ fontSize: 16 }} />}
                onClick={() => window.open(report.href, '_blank', 'noopener,noreferrer')}
              >
                Open Report
              </Button>
            ) : null}
          </>
        ) : null
      }
    >
      {report ? (
        <div className="flex min-h-0 flex-1 flex-col px-6 py-5">
          {data?.unavailable ? (
            <div className="rounded-lg border border-border bg-subtle px-5 py-8 text-center">
              <p className="text-body-sm-strong text-text-primary">Nothing to Report</p>
              <p className="mx-auto mt-1 max-w-xl text-body-sm text-text-secondary">{data.unavailable}</p>
            </div>
          ) : (
            <>
              <div className="mb-3 w-full shrink-0 sm:w-[280px]">
                <Input
                  size="sm"
                  placeholder="Search any column e.g. Salesforce"
                  aria-label="Search the report"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                />
              </div>
              <div className="min-h-0 flex-1">
                <DataTable
                  columns={registerColumns(data?.columns ?? [])}
                  rows={rows}
                  fillHeight
                  loading={data === null}
                  emptyTitle={q ? 'No Row Matches' : 'No Rows'}
                  emptyMessage={q ? 'No row matches the search.' : 'This report has no rows yet.'}
                />
              </div>
            </>
          )}
        </div>
      ) : null}
    </Drawer>
  );
}

export default ReportPreviewDrawer;
