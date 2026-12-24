'use client';

import * as React from 'react';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import { Button, DataTable, Drawer, EmptyState, InfoBanner } from '@ds/components';
import type { OperationalReport } from '@/data/reports';
import { registerInScope, reportEvidence, type RegisterData } from '@/data/report-registers';
import { registerColumns } from './RegisterView';

/**
 * A report's rows: the same columns as the report's own page, read-only. Fills the
 * height it is given. Used by the preview drawer and by the package review's split view.
 */
/** How many rows a preview shows: enough to recognise the report and check its columns. */
const PREVIEW_ROWS = 4;

export function ReportPreviewBody({
  report,
  from,
  to,
  href,
  rest = '',
}: {
  report: OperationalReport;
  /** The scope: only its rows are previewed and counted (YYYY-MM-DD). */
  from: string;
  to: string;
  /**
   * The full report, opened in a new tab. Offered where the preview stops: on the count over the
   * fade, or above the table when every row already fits.
   */
  href?: string;
  /** A sentence before the link to the full report, e.g. that the package holds every row. */
  rest?: string;
}) {
  const [data, setData] = React.useState<RegisterData | null>(null);
  const [noneFound, setNoneFound] = React.useState(false);
  React.useEffect(() => {
    setData(registerInScope(report.id, from, to));
    setNoneFound(reportEvidence(report.id, from, to) === 'noneFound');
  }, [report, from, to]);

  // A preview is a glance at the first rows, so it has no search: finding a row is the full report's job.
  const rows = data?.rows ?? [];
  const more = data !== null && rows.length > PREVIEW_ROWS;
  const empty = data !== null && rows.length === 0;
  const openReport = href ? (
    <Button
      variant="secondary"
      size="sm"
      endIcon={<OpenInNewOutlined sx={{ fontSize: 16 }} />}
      onClick={() => window.open(href, '_blank', 'noopener,noreferrer')}
    >
      Open Report
    </Button>
  ) : null;

  if (data?.unavailable) {
    return (
      <div className="rounded-lg border border-border bg-subtle px-5 py-8 text-center">
        <p className="text-body-sm-strong text-text-primary">Nothing to Report</p>
        <p className="mx-auto mt-1 max-w-xl text-body-sm text-text-secondary">{data.unavailable}</p>
      </div>
    );
  }
  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {href && !more && !empty && data !== null && <div className="mb-3 flex shrink-0 justify-end">{openReport}</div>}
      {/* A preview: the first rows, enough to recognise the report and check its columns. A report
          with no rows says so in one centred state rather than an empty grid of 20 columns. */}
      {empty ? (
        <div className="shrink-0">
          <EmptyState
            size="sm"
            icon={<DescriptionOutlined />}
            title={noneFound ? 'None Found' : 'No Rows in This Report'}
            description={
              noneFound
                ? 'The check covered this scope and found nothing. A clean result is evidence, so the report stays in the package.'
                : 'This report returned no rows for the selected scope. It is still included in the package.'
            }
            action={openReport}
          />
        </div>
      ) : (
      <div className="shrink-0">
        <DataTable
          stickyFirstColumn
          columns={registerColumns(data?.columns ?? [])}
          rows={rows.slice(0, PREVIEW_ROWS)}
          paginated={false}
          loading={data === null}
          emptyTitle="No Rows"
          emptyMessage="This report has no rows yet."
        />
      </div>
      )}
      {/* When there are more rows, a note says so and where the rest is: nothing is withheld. */}
      {more && (
        <div className="mt-3 shrink-0">
          <InfoBanner
            tone="info"
            layout="stacked"
            title={`Previewing ${PREVIEW_ROWS} of ${rows.length} Rows in This Scope`}
            description={
              `The first ${PREVIEW_ROWS} rows are shown so you can check the report's columns and data. ` +
              (rest
                ? `The package includes all ${rows.length} rows of this scope. You can open the full report to view the complete data.`
                : `You can open the full report to view the complete data.`)
            }
            {...(href ? {
                  actionLabel: 'Open Full Report',
                  actionIcon: <OpenInNewOutlined sx={{ fontSize: 16 }} aria-hidden />,
                  onAction: () => window.open(href, '_blank', 'noopener,noreferrer'),
                } : {})}
          />
        </div>
      )}
    </div>
  );
}

/**
 * A report's rows, read beside the page that cites it. The full page (filters, export,
 * schedules) is one step away in the footer, in a new tab so this page stays where it is.
 */
export function ReportPreviewDrawer({
  report,
  reportId,
  from,
  to,
  onClose,
}: {
  report: OperationalReport | null;
  /** The ID the framework cites it by, e.g. E02. */
  reportId?: string;
  /** The scope the rows are read for (YYYY-MM-DD). */
  from: string;
  to: string;
  onClose: () => void;
}) {
  const count = report ? registerInScope(report.id, from, to).rows.length : null;
  return (
    <Drawer
      open={report !== null}
      onClose={onClose}
      width={960}
      icon={<DescriptionOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      title={report?.name ?? ''}
      subtitle={[reportId ? `Report ID: ${reportId}` : null, count !== null ? `${count} ${count === 1 ? 'row' : 'rows'} in this scope` : null]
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
          <ReportPreviewBody report={report} from={from} to={to} />
        </div>
      ) : null}
    </Drawer>
  );
}

export default ReportPreviewDrawer;
