'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont } from '@/components/docs/primitives';
import { ValueChange } from '@ds/components';

const ROWS = [
  { label: 'Department', from: 'Sales', to: 'Finance' },
  { label: 'Job Title', from: 'Account Executive', to: 'Finance Analyst' },
  { label: 'Manager', from: '', to: 'Priya Raman' },
];

export default function ValueChangeDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Value Change"
        description="A value before and after: the old value muted, an arrow, the new value at full strength. For a change that already happened and is shown for a decision or a record."
      />

      <Section title="Inline" description="Both values on one line, wrapping only when they must. For a table cell or a row beside a label.">
        <Example label="Default">
          <ValueChange from="Sales" to="Finance" />
        </Example>
        <Example label="Beside labels, as in a change summary">
          <dl className="grid w-[28rem] grid-cols-[8rem_minmax(0,1fr)] gap-x-4 gap-y-3">
            {ROWS.map((r) => (
              <React.Fragment key={r.label}>
                <dt className="text-body-sm text-text-secondary">{r.label}</dt>
                <dd>
                  <ValueChange from={r.from} to={r.to} />
                </dd>
              </React.Fragment>
            ))}
          </dl>
        </Example>
      </Section>

      <Section title="A missing side" description="A value that was set or cleared reads the empty label in the tertiary tone, never a blank.">
        <Example label="Set">
          <ValueChange from={null} to="Contractor" />
        </Example>
        <Example label="Cleared, with a custom label">
          <ValueChange from="Building 4, Floor 2" to={null} emptyLabel="Not set" />
        </Example>
      </Section>

      <Section title="Stacked" description="The new value under the old, for values long enough to wrap.">
        <Example label="layout stacked">
          <div className="w-80">
            <ValueChange
              layout="stacked"
              from="Finance-Readers, Finance-Approvers"
              to="Finance-Readers, Finance-Approvers, Treasury-Admins"
            />
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'from', type: 'ReactNode', description: 'The value before. Empty reads as emptyLabel.' },
            { name: 'to', type: 'ReactNode', description: 'The value after. Empty reads as emptyLabel.' },
            { name: 'emptyLabel', type: 'string', default: "'Empty'", description: 'What a missing side reads.' },
            { name: 'layout', type: "'inline' | 'stacked'", default: "'inline'", description: 'One line, or the new value under the old.' },
            { name: 'className', type: 'string', description: 'Placement only.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Use it to show a change that already happened: an attribute edited outside IGA, an audit entry.',
            'Put the attribute name beside it, not inside it, so a list of changes lines up.',
          ]}
          donts={[
            'Do not use it for a change the reader is still making; show the field instead.',
            'Do not colour the values red and green; whether a change is good is the decision, not the display.',
          ]}
        />
      </Section>
    </>
  );
}
