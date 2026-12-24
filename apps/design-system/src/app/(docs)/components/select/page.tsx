'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { MultiSelect, Select } from '@ds/components';

const durations = [
  { value: '1', label: '1 hour' },
  { value: '4', label: '4 hours' },
  { value: '8', label: '8 hours' },
  { value: '24', label: '24 hours' },
];

const attributes = [
  { value: 'username', label: 'Username', group: 'Identity' },
  { value: 'email', label: 'Email', group: 'Identity' },
  { value: 'externalId', label: 'External ID', group: 'Identity' },
  { value: 'memberIds', label: 'Member IDs', group: 'Group assignment' },
  { value: 'memberEmails', label: 'Member emails', group: 'Group assignment' },
  { value: 'createdAt', label: 'Created at', group: 'System' },
  { value: 'updatedAt', label: 'Updated at', group: 'System' },
];

export default function SelectDocs() {
  const [a, setA] = React.useState('4');
  const [b, setB] = React.useState('');
  const [attr, setAttr] = React.useState('');
  const [attr2, setAttr2] = React.useState('');
  const [types, setTypes] = React.useState<string[]>(['AWS', 'GitHub']);
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Select"
        description="A single-choice dropdown built on MUI's select-mode field, so it shares the exact label, helper, error, and sizing treatment as Input. Options are passed declaratively as data."
      />

      <Section title="Basic">
        <Example label="selected value">
          <div className="w-64">
            <Select label="Max duration" options={durations} value={a} onChange={setA} />
          </div>
        </Example>
      </Section>

      <Section title="Placeholder & error">
        <Example label="placeholder · error state">
          <div className="w-64">
            <Select label="Duration" options={durations} value={b} onChange={setB} placeholder="Select duration" />
          </div>
          <div className="w-64">
            <Select label="Duration" options={durations} value="" onChange={() => {}} placeholder="Select duration" error="Duration is required" />
          </div>
        </Example>
      </Section>

      <Section
        title="Grouped options"
        description="Give each option a group, in group order, and the list gets a heading wherever the group changes. Headings are small uppercase gray type that stays pinned while the list scrolls; the options under a heading sit one step in from it, so the list reads as heading → its values. Combobox groups and the canvas add-block menu use the same MenuGroupHeading."
      >
        <Example label="options[].group — open the list">
          <div className="w-64">
            <Select label="IGA attribute" options={attributes} value={attr} onChange={setAttr} placeholder="Select IGA attribute" />
          </div>
        </Example>
      </Section>

      <Section
        title="Searchable"
        description="For a long catalog, pass searchable: the open list gets a search box pinned at the top, focused as it opens. Typing narrows the options and a group with no matches drops its heading; group headings pin just under the search box. The field is unchanged, so the value is still one of the options. Arrow down moves from the search box into the list. A searchable list is at least 320px wide so long labels fit. When the option may not exist yet, menuAction pins a create link to the bottom of the list — always visible, out of the way of picking — and passes the search text so the create form can start from it. Use Combobox instead when any typed value is allowed."
      >
        <Example label="searchable · grouped — open, then type “mem”">
          <div className="w-64">
            <Select searchable label="IGA attribute" options={attributes} value={attr2} onChange={setAttr2} placeholder="Select IGA attribute"
              searchPlaceholder="Search attributes"
              emptyText={(q) => `No attribute matches “${q}”`}
              menuAction={{ label: 'Create custom attribute', newTab: true, href: (q) => `/iga/configurations/custom-attributes?create=1${q ? `&name=${encodeURIComponent(q)}` : ''}` }}
            />
          </div>
        </Example>
      </Section>

      <Section title="Sizes">
        <Example label="sm · md">
          <div className="w-52"><Select label="Small" size="sm" options={durations} value={a} onChange={setA} /></div>
          <div className="w-52"><Select label="Medium" size="md" options={durations} value={a} onChange={setA} /></div>
        </Example>
      </Section>

      <Section title="Multi-select">
        <Example label="MultiSelect — checkbox options; nothing chosen reads as emptyLabel; a searchable list opens with the chosen options first">
          <div className="w-72">
            <MultiSelect
              label="Application type"
              emptyLabel="All types"
              value={types}
              onChange={setTypes}
              options={['AWS', 'GitHub', 'Google Workspace', 'Okta', 'Salesforce'].map((v) => ({ value: v, label: v }))}
            />
          </div>
        </Example>
        <p className="mt-2 text-body-sm text-text-secondary">
          For a filter that takes several values. An empty choice means no restriction, so pass an{' '}
          <Code>emptyLabel</Code> that says so (&ldquo;All types&rdquo;, &ldquo;Any application&rdquo;) — never leave the box blank.
        </p>
        <p className="mt-2 text-body-sm text-text-secondary">
          With <Code>searchable</Code>, the list ends in a bar with how many are selected, Clear and Done. Ticks count at once, so
          Done only closes the list. Use <Code>staged</Code> instead when every change reloads a table: its bar has Cancel and Apply.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'options', type: 'SelectOption[]', description: '{ value, label, disabled?, title?, group? } items. title is the full sentence shown when a long label truncates; group puts the option under a category heading (consecutive options share one). In MultiSelect, labelAdornment puts an InfoTip (insideControl) after the label of a row with a description.' },
            { name: 'value / onChange', type: 'string / (v) => void', description: 'Controlled value.' },
            { name: 'label', type: 'string', description: 'Visible field label.' },
            { name: 'hint', type: 'ReactNode', description: 'Info icon on the label with a tooltip. For the sentence a user only needs once.' },
            { name: 'helperText', type: 'ReactNode', description: 'Persistent help under the field.' },
            { name: 'placeholder', type: 'string', description: 'Shown when no value is selected.' },
            { name: 'error', type: 'string', description: 'Error message + error state.' },
            { name: 'size', type: "'sm' | 'md'", default: "'md'", description: 'Control height.' },
            { name: 'searchable', type: 'boolean', default: 'false', description: 'Search box pinned at the top of the open list. Value stays one of the options. Keeps group headings and their indent.' },
            { name: 'emptyText', type: '(query) => string', default: '“No matches for …”', description: 'What the list says when the search matches nothing, e.g. “No attribute matches …”.' },
            { name: 'menuAction', type: '{ label, href, newTab? }', description: 'Create link pinned to the bottom of the open list. href can take the search text to pre-fill the create form; newTab adds the open-in-new icon. Gate it on permission.' },
            { name: 'searchPlaceholder', type: 'string', default: "'Search'", description: 'Placeholder of the search box, e.g. "Search attributes".' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Use for a single choice from a known list.',
            'Provide a label and, when unset, a placeholder.',
            'Keep option labels short and scannable.',
            'A long catalog is fine — the list scrolls after eight rows.',
            'Group a long catalog by what the options are (Identity, System) — every option gets a group, or none does.',
          ]}
          donts={[
            'Don’t use a select for 2 mutually exclusive options (use a toggle/radio).',
            'Don’t rely on placeholder as the label.',
            'Don’t nest rich content in options.',
            'Don’t leave a required select without validation.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { Select } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
