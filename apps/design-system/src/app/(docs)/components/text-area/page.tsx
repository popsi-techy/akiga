'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont } from '@/components/docs/primitives';
import { TextArea } from '@ds/components';

const LONG =
  'Removed privileged access that could be revoked without blocking month-end reporting workflows. The user keeps read-only reporting through the analytics workspace, and the remaining access was reviewed with the team lead before the change.';

export default function TextAreaDocs() {
  const [short, setShort] = React.useState('Moved to Treasury and no longer posts journals.');
  const [long, setLong] = React.useState(LONG);
  const [counted, setCounted] = React.useState('Changed directly in the application during the outage.');

  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Text Area"
        description="A multi-line Input of fixed height. It never grows; text past the last line scrolls inside it, and a fade on that edge says there is more. Hover or focus it and a slim scrollbar appears."
      />

      <Section
        title="Says when there is more"
        description="With more text than fits, the last visible line fades into the box. Hover or click in and a slim scrollbar appears, with no arrow buttons. Scroll to the end and the fade moves to the top: a crisp last line means everything has been read."
      >
        <Example label="Fits: no fade, no bar">
          <div className="w-96">
            <TextArea label="Justification" value={short} onChange={(e) => setShort(e.target.value)} />
          </div>
        </Example>
        <Example label="Overflows: fade on the last line; scrollbar on hover">
          <div className="w-96">
            <TextArea label="Justification" value={long} onChange={(e) => setLong(e.target.value)} />
          </div>
        </Example>
      </Section>

      <Section
        title="Character limit"
        description="Set maxLength and a count sits at the right of the helper line. Typing and pasting stop at the limit, so the reader sees how much room is left instead of finding out from a paste that came up short. The count stays when an error replaces the helper text."
      >
        <Example label="With a limit">
          <div className="w-96">
            <TextArea
              label="Justification"
              required
              maxLength={500}
              helperText="Recorded in the audit log."
              value={counted}
              onChange={(e) => setCounted(e.target.value)}
            />
          </div>
        </Example>
        <Example label="Error keeps the count">
          <div className="w-96">
            <TextArea label="Justification" required maxLength={500} error="Enter a justification" value="" onChange={() => {}} />
          </div>
        </Example>
      </Section>


      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'rows', type: 'number', default: '3', description: 'Visible lines. The box is fixed at this height.' },
            { name: 'maxLength', type: 'number', description: 'The most characters accepted. Shows a "n / max" count on the helper line.' },
            { name: 'label, hint, helperText, error, required, size', type: '…', description: 'As on Input.' },
            { name: 'value, onChange, placeholder', type: '…', description: 'As on Input.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Use it for free text longer than a line: justifications, descriptions, notes.',
            'Size rows to the typical answer, so most never scroll.',
          ]}
          donts={[
            'Do not use Input multiline with minRows where the layout below should stay put; it grows.',
            'Do not restyle its scrollbar locally; it is hidden at rest and shown on hover and focus by design.',
          ]}
        />
      </Section>
    </>
  );
}
