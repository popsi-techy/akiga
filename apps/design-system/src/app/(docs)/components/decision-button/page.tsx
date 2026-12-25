'use client';

import * as React from 'react';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { DecisionButton } from '@ds/components';

export default function DecisionButtonDocs() {
  const [choice, setChoice] = React.useState<'certify' | 'revoke' | null>('certify');
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Decision Button"
        description="One half of a yes or no pair in a table row: Certify and Revoke, Approve and Reject. Chosen, it fills with the color of the decision."
      />

      <Section title="The pair">
        <Example label="Certify or revoke">
          <div className="flex items-center gap-1.5">
            <DecisionButton
              decision="approve"
              label="Certify Read Access on Priya Sharma"
              tooltip="Certify"
              icon={<CheckCircleOutline />}
              pressed={choice === 'certify'}
              onClick={() => setChoice('certify')}
            />
            <DecisionButton
              decision="reject"
              label="Revoke Read Access on Priya Sharma"
              tooltip="Revoke"
              icon={<CancelOutlined />}
              pressed={choice === 'revoke'}
              onClick={() => setChoice('revoke')}
            />
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: "decision", type: "'approve' | 'reject'", description: "Green or red. Required." },
            { name: "label", type: "string", description: "Names the decision and the row. Required." },
            { name: "tooltip", type: "string", default: "the label", description: "The decision in a word or two." },
            { name: "icon", type: "ReactNode", description: "An outlined MUI icon. The button sizes it." },
            { name: "pressed", type: "boolean", description: "The decision made on this row. Leave out when the click opens a form." },
            { name: "disabled", type: "boolean", description: "No decision can be made now." },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={["Show both halves, approve first.", "Name the row in the label."]}
          donts={["Don’t use it for edit, view or delete. Those are Row Actions.", "Don’t use one half alone."]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { DecisionButton } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
