'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { TextAction } from '@ds/components';

export default function TextActionDocs() {
  const [last, setLast] = React.useState('Nothing yet');
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Text Action"
        description="A text-only action with a leading icon, in link blue: how an empty value offers its fix in place (ADR-0034)."
      />
      <Section title="Icon and text" description="The icon names the kind of change; the words name the action. No typed “+”.">
        <Example label="empty values">
          <div className="flex flex-wrap items-center gap-6">
            <TextAction icon={<AddOutlined />} onClick={() => setLast('Assign Manager')}>
              Assign Manager
            </TextAction>
            <TextAction icon={<AddOutlined />} onClick={() => setLast('Add Sponsor')}>
              Add Sponsor
            </TextAction>
            <TextAction icon={<LinkOutlined />} onClick={() => setLast('Link')}>
              Link
            </TextAction>
          </div>
          <p className="mt-3 text-body-sm text-text-secondary">{last}</p>
        </Example>
      </Section>
      <Section title="Use cases">
        <DoDont
          dos={['AddOutlined to add or assign, LinkOutlined to link an account.', 'Name the row in `ariaLabel` when the text does not.']}
          donts={['A typed “+” in the label.', 'Brand orange. Orange is the page’s one next action.', 'A filled button for an in-cell fix.']}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { TextAction } from '@ds/components';`}</Code>
        </p>
      </Section>
      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'icon', type: 'ReactNode', description: 'A 16px outlined icon.' },
            { name: 'children', type: 'ReactNode', description: 'The verb, Title Case.' },
            { name: 'onClick', type: '() => void', description: 'Button action. Row click is stopped.' },
            { name: 'href', type: 'string', description: 'Renders a link instead of a button.' },
            { name: 'ariaLabel', type: 'string', description: 'Names the row when the visible text does not.' },
          ]}
        />
      </Section>
    </>
  );
}
