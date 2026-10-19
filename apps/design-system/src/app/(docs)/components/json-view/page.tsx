'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { JsonView } from '@ds/components';

const SAMPLE = {
  input: {
    attempt: 2,
    maxRetries: 5,
    checkInterval: 'PT5M',
    applications: ['app-okta'],
    service: 'IgaCoreService',
    method: 'checkUserExists',
    payload: { customerId: 'f9e185a5-fc51-4987-a445-00b6eaac9af3', applicationIds: ['app-okta'] },
  },
  output: { result: 'USER_FOUND', exists: true, foundIn: 'app-okta', managerEmail: null },
};

export default function JsonViewDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="JSON View"
        description="A read-only payload in a quiet gray box: the copy button in the corner, line numbers down the left, values colored by type, and objects or arrays that fold to one line."
      />

      <Section
        title="A run payload"
        description="Keys in primary ink, strings green, numbers amber-brown, booleans blue, null muted. No red or orange — they read as errors. Long values wrap. Click a caret, or a folded { … }, to fold or unfold a block."
      >
        <Example label="defaultCollapsed=['$.input.payload']">
          <div className="w-[460px]">
            <JsonView value={SAMPLE} label="Wait for user payload" defaultCollapsed={['$.input.payload']} />
          </div>
        </Example>
      </Section>

      <Section title="Use cases">
        <DoDont
          dos={[
            'A step’s input and output in a run log — what the engine actually sent and received.',
            'An API response an admin needs to read or copy exactly.',
            'fill when it is the only content of a panel, so it takes the height and scrolls inside.',
          ]}
          donts={[
            'A <pre> of JSON.stringify — every value reads the same gray.',
            'Editable JSON — this is read-only; use a form or a code editor field.',
            'Secrets — redact before passing the value in; the copy button copies what is shown.',
          ]}
        />
        <Code>{`import { JsonView } from '@ds/components';`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'value', type: 'unknown', description: 'Any JSON-serialisable value.' },
            { name: 'label', type: 'string', default: "'JSON'", description: 'The copy button’s accessible name.' },
            { name: 'fill', type: 'boolean', default: 'false', description: 'Fill the parent’s height and scroll inside (parent must be a flex column). Otherwise caps at 560px.' },
            { name: 'defaultCollapsed', type: 'string[]', default: '[]', description: 'Paths that start folded, e.g. "$.input.payload".' },
            { name: 'tone', type: "'default' | 'onSubtle'", default: "'default'", description: 'onSubtle on a grey panel: the box turns white so it still reads as its own surface.' },
            { name: 'className', type: 'string', description: 'Extra classes on the outer card.' },
          ]}
        />
      </Section>
    </>
  );
}
