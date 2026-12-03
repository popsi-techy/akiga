'use client';

import * as React from 'react';
import { Button, InfoBanner, Input, Modal, Select, SettingsRow, useToast } from '@ds/components';

const PAGE_SIZES = [10, 25, 50, 100];

export type ExportFormat = 'csv' | 'xlsx' | 'pdf';
/** How each format is named: on the button, and in the note about what is emailed. */
const FORMAT: Record<ExportFormat, { button: string; file: string }> = {
  csv: { button: 'Export CSV', file: 'CSV' },
  xlsx: { button: 'Export Excel', file: 'Excel workbook' },
  pdf: { button: 'Export PDF', file: 'PDF' },
};

/**
 * Export Entitlements — one page of the entitlements table, as a CSV sent to the admin's email.
 *
 * The same anatomy as Import Entitlements via CSV: the export illustration and title, then the
 * choices as grey setting rows (how many rows a page holds, which page), a summary of what will
 * go out, and a note that only that page is exported. Export works on the table as it stands,
 * so a search narrows what is exported.
 */
export function ExportEntitlementsModal({
  open,
  onClose,
  total,
  noun = 'entitlement',
  nounPlural,
  format = 'csv',
}: {
  open: boolean;
  onClose: () => void;
  /** Rows in the table as it stands (after any search). */
  total: number;
  /** What the table lists, singular and lower case — "entitlement", "account". */
  noun?: string;
  /** When the plural is not noun + "s", e.g. "internal identities". */
  nounPlural?: string;
  /** The file the export produces. @default 'csv' */
  format?: ExportFormat;
}) {
  const fmt = FORMAT[format];
  const plural = nounPlural ?? `${noun}s`;
  // Title Case for the heading and options: "Internal Identities".
  const Plural = plural.replace(/\b\w/g, (c) => c.toUpperCase());
  const toast = useToast();
  const [pageSize, setPageSize] = React.useState(10);
  const [page, setPage] = React.useState(1);

  React.useEffect(() => {
    if (!open) return;
    setPageSize(10);
    setPage(1);
  }, [open]);

  const pages = Math.max(1, Math.ceil(total / pageSize));
  const current = Math.min(Math.max(1, page), pages);
  const onPage = Math.max(0, Math.min(pageSize, total - (current - 1) * pageSize));

  const exportCsv = () => {
    onClose();
    toast.success(`Exporting ${onPage} ${onPage === 1 ? noun : plural}. The ${fmt.file} will be emailed to you.`);
  };

  const summary: [string, string][] = [
    [`Total ${Plural}`, total.toLocaleString()],
    ['Selected Page', `${current} of ${pages}`],
    [`${Plural} on This Page`, onPage.toLocaleString()],
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      closePlacement="floating"
      footerAlign="center"
      title={`Export ${Plural}`}
      width={560}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={exportCsv} disabled={total === 0}>
            {fmt.button}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-1">
        <div className="flex flex-col items-center px-6 pt-1 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- a static illustration */}
          <img src="/illustrations/export-csv.svg" alt="" width={56} height={56} className="mb-1.5 select-none" draggable={false} />
          <p className="text-h5 text-text-primary">Export {Plural}</p>
        </div>

        <SettingsRow surface="subtle" title="Rows per Page" description={`How many ${plural} one exported page holds.`}>
          <div className="w-44">
            <Select
              ariaLabel="Rows per page"
              value={String(pageSize)}
              onChange={(v) => {
                setPageSize(Number(v));
                setPage(1);
              }}
              options={PAGE_SIZES.map((n) => ({ value: String(n), label: `${n} ${Plural}` }))}
            />
          </div>
        </SettingsRow>

        <SettingsRow surface="subtle" title="Page to Export" description="Which page of the current table to export.">
          <div className="w-44">
            <Input
              aria-label="Page to export"
              type="number"
              inputProps={{ min: 1, max: pages }}
              value={String(current)}
              onChange={(e) => setPage(Number.parseInt(e.target.value, 10) || 1)}
              endAdornment={<span className="shrink-0 whitespace-nowrap text-body-sm text-text-secondary">of {pages}</span>}
            />
          </div>
        </SettingsRow>

        <section>
          <p className="mb-2 text-overline uppercase text-text-tertiary">Summary</p>
          <dl className="divide-y divide-border-subtle rounded-lg border border-border">
            {summary.map(([label, value]) => (
              <div key={label} className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)] gap-4 px-4 py-3">
                <dt className="text-body-sm text-text-secondary">{label}</dt>
                <dd className="text-body-sm-medium tabular-nums text-text-primary">{value}</dd>
              </div>
            ))}
          </dl>
        </section>

        <InfoBanner
          title="Selected Page Only"
          description={`Only the ${plural} on the selected page are exported, and the ${fmt.file} is emailed to you.`}
        />
      </div>
    </Modal>
  );
}

export default ExportEntitlementsModal;
