'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Rules, Code } from '@/components/docs/primitives';
import { TextAction } from '@ds/components';

export default function TextActionDocs() {
  const [last, setLast] = React.useState('Nothing yet');
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Text Action"
        description="Fixes an empty value, in place."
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
      <Section title="Use Cases">
        <DoDont
          doExample={
            <TextAction icon={<AddOutlined />} onClick={() => setLast('Assign Manager')}>
              Assign Manager
            </TextAction>
          }
          dontExample={<span className="text-body-sm-medium text-brand">+ Assign Manager</span>}
          dos={['An outlined icon and link-blue text.']}
          donts={['A typed “+”, or brand orange.']}
        />
      </Section>
      <Section title="Rules">
        <Rules
          rules={[
            { rule: 'Leads with a 16px outlined icon, never a typed “+”', adr: '0034' },
            { rule: 'Link blue, never brand orange', adr: '0071' },
            { rule: 'Inside a sentence it drops the icon', adr: '0034' },
            { rule: 'Name the row in ariaLabel when the text does not', adr: '0034' },
          ]}
        />
        <p className="mt-4 text-body-sm text-text-tertiary">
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
