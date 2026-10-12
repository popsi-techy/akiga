'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { CopyButton, CopyValue, Input } from '@ds/components';

export default function CopyButtonDocs() {
  const [url, setUrl] = React.useState('https://api.acme.com/v1/users');
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Copy Button"
        description="The one copy behaviour in the product: a copy icon, a click copies, the icon turns into a green check and the tooltip says “Copied”. No toast — the confirmation sits where the click was."
      />

      <Section title="In a field">
        <Example label="Input withCopy (editable) · Input copyable (read-only)">
          <div className="flex w-96 flex-col gap-5">
            <Input label="Endpoint" value={url} onChange={(e) => setUrl(e.target.value)} withCopy />
            <Input label="Redirect URL" value="https://iga.example.com/oauth/callback" copyable />
          </div>
        </Example>
      </Section>

      <Section title="Inline value">
        <Example label="CopyValue — an ID in a header or info row">
          <CopyValue value="app-salesforce-7f3c" label="ID" />
        </Example>
      </Section>

      <Section title="Standalone">
        <Example label="CopyButton — always visible">
          <CopyButton value="ext-30281" label="external ID" />
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'value', type: 'string', description: 'The exact text copied. The button disables while it is empty.' },
            { name: 'label', type: 'string', description: 'What is copied, for the accessible name — "Copy endpoint".' },
            { name: 'reveal', type: "'always' | 'hover'", default: "'always'", description: 'hover: hidden until the nearest .group ancestor is hovered or holds keyboard focus.' },
            { name: 'CopyValue.textClassName', type: 'string', description: 'Type style for an inline value, e.g. the header caption.' },
            { name: 'useCopyToClipboard()', type: '{ copied, copy }', description: 'The shared behaviour, for a control the components above do not cover.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Use Input withCopy / copyable for fields, CopyValue for inline values, CopyButton elsewhere.',
            'Reveal on hover inside fields and rows; keyboard focus reveals it too.',
          ]}
          donts={[
            'Don’t hand-roll a clipboard button or confirm with a toast — the check and “Copied” are the confirmation.',
            'Don’t mix icon sizes: 16px in buttons and fields, 15px beside inline text.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { CopyButton, CopyValue } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
