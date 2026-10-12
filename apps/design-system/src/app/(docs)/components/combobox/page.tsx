'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Combobox, type ComboboxOption } from '@ds/components';

const FIELDS: ComboboxOption[] = [
  { value: 'userName', group: 'Detected in response', hint: 'jane.doe@example.com' },
  { value: 'givenName', group: 'Detected in response', hint: 'Jane' },
  { value: 'department', group: 'Detected in response', hint: 'Engineering' },
  { value: 'employeeNumber', group: 'Used in this application', hint: 'Accounts Fetch' },
  { value: 'manager', group: 'Standard user fields' },
  { value: 'phoneNumber', group: 'Standard user fields' },
];

export default function ComboboxDocs() {
  const [field, setField] = React.useState('');
  const [plain, setPlain] = React.useState('Engineering');
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Combobox"
        description="A text field with suggestions — for a value the product can usually predict but must never restrict, such as an application field name. Pick a suggestion, type your own, or edit the one you picked."
      />

      <Section title="Grouped suggestions">
        <Example label="mono · grouped with hints">
          <div className="w-72">
            <Combobox
              label="App attribute"
              placeholder="Enter a field e.g. userName"
              value={field}
              onChange={setField}
              options={FIELDS}
              mono
            />
          </div>
        </Example>
      </Section>

      <Section title="Plain">
        <Example label="flat list">
          <div className="w-72">
            <Combobox
              label="Department"
              placeholder="Enter a department e.g. Finance"
              value={plain}
              onChange={setPlain}
              options={['Engineering', 'Finance', 'Security', 'Sales'].map((value) => ({ value }))}
            />
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'value', type: 'string', description: 'The field text — always what is shown and saved.' },
            { name: 'onChange', type: '(value: string) => void', description: 'Called on every keystroke and on picking a suggestion.' },
            { name: 'options', type: 'ComboboxOption[]', description: '{ value, hint?, group? } — suggestions only; any text is accepted.' },
            { name: 'mono', type: 'boolean', default: 'false', description: 'Monospace the value and options — for field names, keys and paths.' },
            { name: 'label / placeholder / ariaLabel', type: 'string', description: 'As on Input.' },
            { name: 'error / helperText', type: 'string / ReactNode', description: 'As on Input.' },
            { name: 'size', type: "'xs' | 'sm' | 'md'", default: "'sm'", description: 'Shared control-height scale.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Use it when the value is usually one of a known set but may be anything — field names, header keys, paths.',
            'Group suggestions by where they come from, most trustworthy first, and put a sample value in the hint.',
          ]}
          donts={[
            'Don’t use it when only listed values are valid — that is a Select.',
            'Don’t clear what the user typed because it is not in the list.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { Combobox } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
