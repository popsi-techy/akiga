'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont } from '@/components/docs/primitives';
import { EntityTitle } from '@ds/components';

export default function EntityTitleDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Entity Title"
        description="The text of a heading that names records, read as a phrase. Names keep the heading's weight; the words that join them drop to regular weight in the secondary ink. The weight change alone separates them, as in the SoD resolution header."
      />

      <Section title="In a modal or drawer heading" description="It takes its size from the heading around it. Pass it as the Modal or Drawer title.">
        <Example label="A record and where it lives (Modal, text-h5)">
          <h2 className="text-h5 text-text-primary">
            <EntityTitle parts={['Entitlement Graph of', { name: 'System Administrator' }, 'in', { name: 'Salesforce' }]} />
          </h2>
        </Example>
        <Example label="Two records (the SoD resolution header)">
          <h2 className="text-h5 text-text-primary">
            <EntityTitle parts={[{ name: 'Finance Payments Policy' }, '– Violated by', { name: 'Alex Kim' }]} />
          </h2>
        </Example>
        <Example label="One record (Drawer, text-h4)">
          <h2 className="text-h4 text-text-primary">
            <EntityTitle parts={['Access Review of', { name: 'Q4 Finance Certification' }]} />
          </h2>
        </Example>
        <Example label="A long name wraps with the phrase">
          <div className="w-96">
            <h2 className="text-h5 text-text-primary">
              <EntityTitle parts={['Entitlement Graph of', { name: 'FINANCE_CURATED_EU_READ_REPORTING' }, 'in', { name: 'Snowflake' }]} />
            </h2>
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            {
              name: 'parts',
              type: 'Array<string | { name: ReactNode }>',
              description: 'The phrase in order. A string is joining text (regular weight, text-secondary); { name } is a record (heading weight, text-primary). Parts are joined with spaces.',
            },
            { name: 'className', type: 'string', description: 'Placement only.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Use it whenever a modal, drawer or page heading names a specific record.',
            'Write it as a phrase someone would say: "Entitlement Graph of System Administrator in Salesforce".',
            'Name the application when the same name can exist in more than one, as for an entitlement.',
          ]}
          donts={[
            'Do not separate parts with slashes, dots or colons; the weight change does that.',
            'Do not set the whole heading at one weight ("Entitlement Graph: System Administrator").',
            'Do not use it for a heading that names no record ("Assign Entitlements"), and do not make parts links.',
          ]}
        />
      </Section>
    </>
  );
}
