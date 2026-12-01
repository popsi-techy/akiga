'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { ViewDetailsButton } from '@ds/components';

export default function ViewDetailsButtonDocs() {
  const [last, setLast] = React.useState('Nothing yet');
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="View Details Button"
        description="The ⓘ that opens a row's details in a drawer or side panel. One look everywhere: quiet at rest, brand ink on hover."
      />
      <Section title="In a row" description="Its click opens the details and never reaches the row behind it.">
        <Example label="actions column">
          <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3">
            <span className="text-body-sm-strong text-text-primary">AdministratorAccess</span>
            <ViewDetailsButton label="View details for AdministratorAccess" onClick={() => setLast('Opened details')} />
          </div>
          <p className="mt-3 text-body-sm text-text-secondary">{last}</p>
        </Example>
      </Section>
      <Section title="Use cases">
        <DoDont
          dos={[
            'A details-only actions column, or beside other controls in a row.',
            'Name the row in `label`: “View details for AdministratorAccess”.',
            'RowActions when the row also offers Remove; it renders this button first.',
          ]}
          donts={[
            'An eye icon for details. The eye is for showing secrets and previewing files.',
            'A hand-built icon button with its own hover. Use this one.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { ViewDetailsButton } from '@ds/components';`}</Code>
        </p>
      </Section>
      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'onClick', type: '() => void', description: 'Opens the details.' },
            { name: 'label', type: 'string', description: 'Accessible name that includes the row.' },
            { name: 'tooltip', type: 'string', default: "'View Details'", description: 'Hover label.' },
          ]}
        />
      </Section>
    </>
  );
}
