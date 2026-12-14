'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont } from '@/components/docs/primitives';
import { CountToggle, Legend, LegendLine } from '@ds/components';

export default function LegendDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Legend"
        description="A chart's or canvas's key: each mark drawn exactly as it appears, beside what it means. Items wrap, 24px apart in a row and 8px between rows."
      />
      <Section title="Examples">
        <Example label="Graph key">
          <Legend
            label="Graph key"
            items={[
              { mark: <LegendLine />, label: 'Parent to child' },
              { mark: <LegendLine dashed />, label: 'Dependency' },
              { mark: <CountToggle count={3} open={false} onToggle={() => {}} label="" size="sm" decorative />, label: 'Opens the next level' },
            ]}
          />
        </Example>
      </Section>
      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'items', type: 'LegendItem[]', description: 'Each mark as drawn, and what it means.' },
            { name: 'label', type: 'string', default: "'Key'", description: 'Accessible name.' },
            { name: 'LegendLine', type: '{ dashed?: boolean }', description: 'A connector line mark.' },
          ]}
        />
      </Section>
      <Section title="Guidelines">
        <DoDont dos={['Draw marks with the same components the canvas uses.']} donts={['Do not put interactive controls in a legend; use decorative marks.']} />
      </Section>
    </>
  );
}
