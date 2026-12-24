'use client';

import * as React from 'react';
import { StatusChip } from '@ds/components';
import type { ComplianceClause } from '@/data/reports';
import { ReportEvidenceCard } from './ReportEvidenceCard';

/**
 * The reports of a package that is not mapped to a framework's controls (ISO/IEC 27001): a plain
 * list in Report ID order, on the same card the mapped frameworks use, each saying whether it is in
 * the package for the selected scope. No grouping: any would read as the standard's own structure.
 */
export function PackageReportList({
  evidence,
  onPreview,
}: {
  evidence: ComplianceClause[];
  onPreview: (evidence: ComplianceClause) => void;
}) {
  return (
    <ul className="flex flex-col gap-2">
      {evidence.map((e) => (
        <ReportEvidenceCard
          key={e.id}
          id={`report-${e.evidencedById}`}
          evidence={e}
          onPreview={onPreview}
          status={
            e.state === 'notAvailable' ? (
              <StatusChip intent="danger" dot={false} label="Left Out of Package" />
            ) : (
              <StatusChip intent="success" dot={false} label="Included in Package" />
            )
          }
        />
      ))}
    </ul>
  );
}
