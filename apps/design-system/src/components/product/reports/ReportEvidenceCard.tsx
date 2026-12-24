'use client';

import * as React from 'react';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Button, IconTile, InfoBanner, Tooltip } from '@ds/components';
import { OPERATIONAL_REPORTS, gapReason, type ComplianceClause } from '@/data/reports';

/** What completes a report's gap: the scope fix when it has no data, the written fix when it is Partial. */
export function nextStep(e: ComplianceClause): string | undefined {
  return e.state === 'notAvailable' ? e.action : e.state === 'partial' ? e.gapFix : undefined;
}

/**
 * One report in an evidence package: its name and Report ID, a preview, and why it falls short when
 * it does. The one card for a report on every compliance framework page, so a report always looks
 * the same whether it sits under a control consideration (SAMA) or in a plain list (ISO/IEC 27001).
 */
export function ReportEvidenceCard({
  evidence: e,
  onPreview,
  status,
  id,
}: {
  evidence: ComplianceClause;
  /** Whether the report is in the package, where no control consideration above it says so. */
  status?: React.ReactNode;
  /** Anchor, for a link that scrolls to this card. */
  id?: string;
  onPreview: (evidence: ComplianceClause) => void;
}) {
  const reason = gapReason(e);
  // Nothing for the scope means nothing to preview; opening rows from other dates would contradict it.
  const canPreview = e.state !== 'notAvailable' && Boolean(e.evidencedById && OPERATIONAL_REPORTS.find((o) => o.id === e.evidencedById)?.href);
  return (
    <li id={id} className="scroll-mt-4 rounded-md border border-border bg-surface px-3 py-2.5">
      <div className="flex items-center gap-3">
        <IconTile icon={<DescriptionOutlined />} size="sm" tone={e.state === 'notAvailable' ? 'neutral' : 'brand'} />
        <div className="min-w-0 flex-1">
          <span className="block truncate text-body-sm-medium text-text-primary">{e.evidencedBy}</span>
          <span className="block text-caption tabular-nums text-text-tertiary">Report ID: {e.ref}
            {e.noneFound && (
              <>
                <span aria-hidden> · </span>
                <span className="text-[var(--ds-color-status-success-fg)]">None found in this scope</span>
              </>
            )}
          </span>
        </div>
        {status}
        {canPreview ? (
          <Tooltip title="Preview Report">
            <Button variant="tertiary" size="sm" iconOnly aria-label={`Preview ${e.evidencedBy}`} onClick={() => onPreview(e)}>
              <VisibilityOutlined sx={{ fontSize: 18 }} />
            </Button>
          </Tooltip>
        ) : null}
      </div>
      {reason && (
        <InfoBanner
          tone="warning"
          layout="stacked"
          // Under a package status, the reason says why the report is left out, then what to do.
          title={status ? 'Left out of the package because it has no data in this scope.' : nextStep(e) ? reason : undefined}
          // No data reads as a suggestion of its own; a partial report's fix is an instruction.
          description={e.state === 'partial' && e.gapFix ? `To complete it: ${e.gapFix}` : (nextStep(e) ?? reason)}
          className="mt-2.5 !rounded-md !px-3 !py-2.5"
        />
      )}
    </li>
  );
}
