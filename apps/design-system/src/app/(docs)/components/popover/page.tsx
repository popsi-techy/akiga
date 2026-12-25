'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Button, DatePicker, Popover } from '@ds/components';

export default function PopoverDocs() {
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const [date, setDate] = React.useState('');
  const close = () => setAnchor(null);
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Popover"
        description="A small panel that opens under the control that was clicked: a schedule to set, a date to pick, the notifications."
      />

      <Section title="Basic">
        <Example label="One short group of fields">
          <Button variant="secondary" aria-haspopup="dialog" aria-expanded={Boolean(anchor)} onClick={(e) => setAnchor(e.currentTarget)}>
            Set End Date
          </Button>
          <Popover anchorEl={anchor} onClose={close} ariaLabel="End Date" align="start" width={280}>
            <div className="space-y-3 p-3">
              <DatePicker ariaLabel="End date" value={date} onChange={setDate} />
              <div className="flex justify-end gap-2">
                <Button size="sm" variant="secondary" onClick={close}>
                  Cancel
                </Button>
                <Button size="sm" disabled={!date} onClick={close}>
                  Save
                </Button>
              </div>
            </div>
          </Popover>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'anchorEl', type: 'HTMLElement | null', description: 'The control it opens from. Open while set.' },
            { name: 'onClose', type: '() => void', description: 'Escape, or a click outside.' },
            { name: 'ariaLabel', type: 'string', description: 'Names the panel. Required.' },
            { name: 'align', type: "'start' | 'end'", default: "'end'", description: 'Which edge of the control it lines up with.' },
            { name: 'width', type: 'number', description: 'Fits its content by default.' },
            { name: 'maxHeight', type: 'number', description: 'After this, a scroll region inside takes over. Always stays inside the window.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={['Keep it to one short group of fields, or one list to read.', 'Give the content its own padding. The panel has none.']}
          donts={[
            'Don’t build a list of actions in it. That is Menu.',
            'Don’t use it for filters. That is Filter Popover.',
            'Don’t put a long form in it. That is a Modal or Drawer.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { Popover } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
