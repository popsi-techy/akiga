'use client';

import * as React from 'react';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import { Button, DataTable, Drawer } from '@ds/components';
import type { OperationalReport } from '@/data/reports';
import { buildRegister } from '@/data/report-registers';
import { registerColumns } from './RegisterView';

/**
 * A report's rows: the same columns as the report's own page, read-only. Fills the
 * height it is given. Used by the preview drawer and by the package review's split view.
 */
/** How many rows a preview shows: enough to recognise the report and check its columns. */
const PREVIEW_ROWS = 4;
/** Rows drawn under the fade, so the table visibly continues past the preview. */
const FADED_ROWS = 3;

export function ReportPreviewBody({
  report,
  href,
  rest = '',
}: {
  report: OperationalReport;
  /**
   * The full report, opened in a new tab. Offered where the preview stops: on the count over the
   * fade, or above the table when every row already fits.
   */
  href?: string;
  /** A sentence before the link to the full report, e.g. that the package holds every row. */
  rest?: string;
}) {
  const [data, setData] = React.useState<ReturnType<typeof buildRegister> | null>(null);
  React.useEffect(() => {
    setData(buildRegister(report.id));
  }, [report]);

  // A preview is a glance at the first rows, so it has no search: finding a row is the full report's job.
  const rows = data?.rows ?? [];
  const more = data !== null && rows.length > PREVIEW_ROWS;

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
      {href && !more && data !== null && (
        <div className="mb-3 flex shrink-0 justify-end">
          <Button
            variant="secondary"
            size="sm"
            endIcon={<OpenInNewOutlined sx={{ fontSize: 16 }} />}
            onClick={() => window.open(href, '_blank', 'noopener,noreferrer')}
          >
            Open Report
          </Button>
        </div>
      )}
      {/*
        A preview: the first rows, enough to recognise the report and check its columns. When
        there are more, two further rows fade into the surface under a count, so the table reads
        as continuing rather than ending. A fade and not a blur or a lock: nothing is withheld,
        the rest is simply in the full report.
      */}
      <div className="relative shrink-0">
        <DataTable
          columns={registerColumns(data?.columns ?? [])}
          rows={rows.slice(0, more ? PREVIEW_ROWS + FADED_ROWS : PREVIEW_ROWS)}
          paginated={false}
          loading={data === null}
          emptyTitle="No Rows"
          emptyMessage="This report has no rows yet."
        />
        {more && (
          <div
            // A pixel past the table on three sides, so its side and bottom borders fade with the
            // rows: the table dissolves into the page instead of ending in a box.
            className="absolute -inset-x-px -bottom-px flex h-[200px] flex-col items-center justify-end pb-5 text-center"
            // Above the table's pinned first column (z-index 3) and its scroll-edge shadows (z-raised,
            // 10), so both fade out with the rows instead of running through the fade as hard lines.
            style={{
              zIndex: 11,
              background:
                'linear-gradient(to bottom, color-mix(in srgb, var(--ds-color-surface-default) 0%, transparent), color-mix(in srgb, var(--ds-color-surface-default) 70%, transparent) 35%, var(--ds-color-surface-default) 72%)',
            }}
          >
            {/* The message sits on the fade itself: what is shown, then the way to the rest. */}
            <p className="text-body-strong text-text-primary">
              Previewing {PREVIEW_ROWS} of {rows.length} rows
            </p>
            {rest && <p className="mt-1 text-body-sm text-text-secondary">{rest}</p>}
            {href && (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1.5 inline-flex items-center gap-1 rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
              >
                Open Full Report
                <OpenInNewOutlined sx={{ fontSize: 16 }} aria-hidden />
              </a>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** How many rows a report has, for a subtitle. */
export function reportRowCount(report: OperationalReport): number {
  return buildRegister(report.id).rows.length;
}

/**
 * A report's rows, read beside the page that cites it. The full page (filters, export,
 * schedules) is one step away in the footer, in a new tab so this page stays where it is.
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
  const count = report ? reportRowCount(report) : null;
  return (
    <Drawer
      open={report !== null}
      onClose={onClose}
      width={960}
      icon={<DescriptionOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      title={report?.name ?? ''}
      subtitle={[reportId ? `Report ID: ${reportId}` : null, count !== null ? `${count} ${count === 1 ? 'row' : 'rows'}` : null]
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
          <ReportPreviewBody report={report} />
        </div>
      ) : null}
    </Drawer>
  );
}

export default ReportPreviewDrawer;
