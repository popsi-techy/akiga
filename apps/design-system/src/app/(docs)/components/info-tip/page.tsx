'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont } from '@/components/docs/primitives';
import { Avatar, HoverCard, InfoTip } from '@ds/components';

export default function InfoTipDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Info Tip"
        description="The grey ⓘ that explains on hover. A string shows as a label tooltip; a Hover Card shows as a details card. Clicking does nothing more (ADR-0048)."
      />
      <Section title="Examples">
        <Example label="Label tooltip beside a field label">
          <span className="inline-flex items-center gap-1 text-body-sm-strong">
            Correlation Attribute <InfoTip content="The attribute that matches an app account to a user identity." label="About Correlation Attribute" />
          </span>
        </Example>
        <Example label="Details card beside a name">
          <span className="inline-flex items-center gap-1.5 text-body-sm">
            Emily Davis
            <InfoTip
              label="Details for Emily Davis"
              content={<HoverCard leading={<Avatar name="Emily Davis" size="md" kind="person" />} title="Emily Davis" subtitle="emily.davis@acme.com" facts={[{ label: 'Job Title', value: 'Finance Analyst' }, { label: 'Department', value: 'Finance' }]} />}
            />
          </span>
        </Example>
      </Section>
      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'content', type: 'ReactNode', description: 'A string (label tooltip) or a node such as HoverCard (card).' },
            { name: 'label', type: 'string', description: 'Accessible name, e.g. "Details for Emily Davis". Required unless insideControl.' },
            { name: 'insideControl', type: 'boolean', default: 'false', description: 'Inside a button-like row: leaves the tab order and swallows the click.' },
            { name: 'size', type: '14 | 15', default: '14', description: '14 beside 13px text, 15 beside 14px text.' },
            { name: 'placement', type: 'TooltipPlacement', default: "'top'", description: 'Where the tooltip opens.' },
          ]}
        />
      </Section>
      <Section title="Guidelines">
        <DoDont
          dos={['Use it to explain or to show a record without leaving the page.', 'Give it a label naming what it explains.']}
          donts={['Do not use it to open a drawer or modal; that ⓘ is link blue (ADR-0048).', 'Do not hand-roll the ⓘ span and Tooltip.']}
        />
      </Section>
    </>
  );
}
