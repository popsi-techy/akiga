'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont } from '@/components/docs/primitives';
import { DismissButton, IdentityCell } from '@ds/components';

export default function DismissButtonDocs() {
  const [people, setPeople] = React.useState(['Alice Brown', 'Carlos Diaz', 'Emma Clark']);

  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Dismiss Button"
        description="The one ✕ that removes or clears something. A bare ✕ at rest; on hover and focus a round grey disc shows its target. The label names what goes, because an icon says close, not what is closed."
      />

      <Section
        title="Removing an item"
        description="Hover a row's ✕: the disc is the hit area, 24px at sm, the WCAG 2.5.8 minimum."
      >
        <Example label="sm, beside each picked item">
          <div className="flex w-72 flex-col gap-1">
            {people.map((p) => (
              <div key={p} className="flex items-center justify-between gap-2 rounded-md px-2 py-1.5 hover:bg-subtle">
                <IdentityCell name={p} />
                <DismissButton ariaLabel={`Remove ${p}`} onClick={() => setPeople(people.filter((x) => x !== p))} />
              </div>
            ))}
            {people.length === 0 && (
              <button type="button" className="text-left text-caption text-text-link" onClick={() => setPeople(['Alice Brown', 'Carlos Diaz', 'Emma Clark'])}>
                Reset Example
              </button>
            )}
          </div>
        </Example>
        <Example label="md, at the end of a 32px+ toolbar such as a table's selection strip">
          <DismissButton size="md" ariaLabel="Clear Selection" onClick={() => undefined} />
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'onClick', type: '(e) => void', description: 'Removes or clears the thing it labels.' },
            { name: 'ariaLabel', type: 'string', description: 'Required. What goes: “Remove Alice Brown”, “Clear Selection”.' },
            { name: 'size', type: "'sm' | 'md'", default: "'sm'", description: 'sm: 24px target, 16px icon. md: 32px target, 18px icon.' },
            { name: 'disabled', type: 'boolean', description: 'Greys the ✕ and drops the hover disc.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Name the thing in the label, not the action alone: “Remove Alice Brown”.',
            'Use it wherever a ✕ removes an item from a list or clears a selection or value.',
          ]}
          donts={[
            'Do not use it to close a Drawer, Modal or Dialog; they own their close button.',
            'Do not use it to delete a record; that is a bin icon with a danger hover.',
            'Do not put it inside another button. A ✕ drawn in a chip that toggles as a whole, like Quick Filter, is decoration.',
          ]}
        />
      </Section>
    </>
  );
}
