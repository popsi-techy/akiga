'use client';

import * as React from 'react';
import WidgetsOutlined from '@mui/icons-material/WidgetsOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Button, ChecklistMenu } from '@ds/components';

const GROUPS = [
  { heading: 'Summary Tiles', options: [{ id: 'apps', label: 'Applications' }, { id: 'ids', label: 'Internal Identities' }] },
  { heading: 'Cards', options: [{ id: 'cert', label: 'Access Certification' }, { id: 'sod', label: 'SoD Policies', locked: true }] },
];

export default function ChecklistMenuDocs() {
  const [on, setOn] = React.useState<string[]>(['apps', 'ids', 'cert']);
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Checklist Menu"
        description="Which of a set are shown, as grouped checkboxes in a small panel under a trigger. Each tick applies at once."
      />
      <Section title="Show or hide" description="Locked options stay on. The same list renders inside Customize Columns, which stages until Apply.">
        <Example label="dashboard cards">
          <ChecklistMenu
            title="Dashboard Cards"
            trigger={({ onClick }) => (
              <Button variant="secondary" size="sm" startIcon={<WidgetsOutlined />} onClick={onClick}>
                Cards
              </Button>
            )}
            groups={GROUPS}
            isChecked={(id) => on.includes(id)}
            onToggle={(id, v) => setOn((prev) => (v ? [...prev, id] : prev.filter((x) => x !== id)))}
          />
          <p className="mt-3 text-body-sm text-text-secondary">Shown: {on.join(', ') || 'none'}</p>
        </Example>
      </Section>
      <Section title="Use cases">
        <DoDont
          dos={['Show or hide parts of a page whose effect is visible at once.', 'ChecklistGroups alone inside a panel that has its own footer.']}
          donts={['Table columns: use TableColumnsMenu, which stages until Apply.', 'Choices that are not on or off: use a Menu or a Select.']}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { ChecklistMenu, ChecklistGroups } from '@ds/components';`}</Code>
        </p>
      </Section>
      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'title', type: 'string', description: 'Panel title and accessible name.' },
            { name: 'trigger', type: '({ onClick, open }) => ReactNode', description: 'The control that opens the panel.' },
            { name: 'groups', type: 'ChecklistGroup[]', description: 'Headings and their options; an option can be `locked`.' },
            { name: 'isChecked', type: '(id) => boolean', description: 'Whether an option is on.' },
            { name: 'onToggle', type: '(id, checked) => void', description: 'Called as each box is ticked.' },
            { name: 'width', type: 'number', default: '264', description: 'Panel width.' },
          ]}
        />
      </Section>
    </>
  );
}
