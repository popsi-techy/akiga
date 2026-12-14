'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont } from '@/components/docs/primitives';
import { AppIcon, Avatar, HoverCard, StatusChip } from '@ds/components';

export default function HoverCardDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Hover Card"
        description="The details card an Info Tip opens: what a record is, one hover away, with its own link out. Padding equals the card's 12px corner, so content starts at the corner's centre."
      />
      <Section title="Examples">
        <Example label="Person with facts and a link out">
          <div className="inline-block rounded-lg border border-border bg-surface shadow-sm">
            <HoverCard
              leading={<Avatar name="Emily Davis" size="md" kind="person" />}
              title="Emily Davis"
              subtitle="emily.davis@acme.com"
              onOpen={() => {}}
              openLabel="Open Emily Davis’s identity page"
              openTitle="Open Identity Page"
              facts={[
                { label: 'Job Title', value: 'Finance Analyst' },
                { label: 'Department', value: 'Finance' },
                { label: 'Status', value: <StatusChip intent="success" label="Active" />, wide: true },
              ]}
            />
          </div>
        </Example>
        <Example label="Application with a description">
          <div className="inline-block rounded-lg border border-border bg-surface shadow-sm">
            <HoverCard
              leading={<AppIcon app="Salesforce" size={36} variant="outlined" />}
              title="Salesforce"
              subtitle="Application"
              facts={[{ label: 'App Accounts', value: '1,204' }, { label: 'Entitlements', value: '86' }]}
            >
              <p className="text-body-sm text-text-secondary">CRM used by Sales and Support.</p>
            </HoverCard>
          </div>
        </Example>
      </Section>
      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'leading', type: 'ReactNode', description: 'Avatar, AppIcon or badge before the title.' },
            { name: 'title / subtitle', type: 'ReactNode', description: 'The record and one line about it.' },
            { name: 'onOpen, openLabel, openTitle', type: '() => void, string, string', description: 'Link out to the record page. Omit when it has none.' },
            { name: 'facts', type: 'HoverCardFact[]', description: 'Two-column grid of caption label over value; wide takes both columns.' },
            { name: 'children', type: 'ReactNode', description: 'Free content above the facts.' },
            { name: 'width', type: 'number', default: '288', description: 'Card width in px.' },
          ]}
        />
      </Section>
      <Section title="Guidelines">
        <DoDont
          dos={['Open it from an Info Tip.', 'Keep facts to what answers "which one is this?".']}
          donts={['Do not build a card shell by hand in a product Tip file.', 'Do not put actions other than the link out in it.']}
        />
      </Section>
    </>
  );
}
