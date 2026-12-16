'use client';

import * as React from 'react';
import { PageHeader, Section, Example } from '@/components/docs/primitives';
import { InfoBanner, StatusChip, StatusSummary } from '@ds/components';

export default function StatusSummaryDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Status Summary"
        description="Where a record stands, at the top of its drawer: a panel heading with when it last changed, then the current status in one filled row. What explains the status sits under the row."
      />

      <Section title="Default" description="The panel heading with the time on its right, and the status chip in the row.">
        <Example label="Pending">
          <div className="w-[32rem]">
            <StatusSummary at="Aug 23, 2026" status={<StatusChip intent="warning" label="Pending" />} />
          </div>
        </Example>
      </Section>

      <Section title="With a note and an explanation" description="A short caption under the label, and a banner under the row when the status needs a reason.">
        <Example label="Failed after retries">
          <div className="w-[32rem]">
            <StatusSummary
             
              at="Nov 30, 2026 · 6:21 AM"
              note="3 attempts"
              status={<StatusChip intent="danger" label="Failed" />}
            >
              <InfoBanner tone="danger" layout="stacked" description="The application owner reported that the change could not be made." />
            </StatusSummary>
          </div>
        </Example>
      </Section>
    </>
  );
}
