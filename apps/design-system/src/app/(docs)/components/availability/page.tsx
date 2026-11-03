'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Availability } from '@ds/components';

export default function AvailabilityDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Availability"
        description="What is down, then what still works. One quiet block: a mark, a headline, and two short lists stacked in reading order."
      />

      <Section title="Partial impact">
        <Example label="headline · three down · one up">
          <div className="w-full max-w-xl">
            <Availability
              headline="Three services are affected"
              down={['Access requests', 'Access reviews', 'Provisioning']}
              up={['Sign-in']}
              note="We are working to restore normal operation."
            />
          </div>
        </Example>
      </Section>

      <Section title="One service">
        <Example label="one down · the rest up">
          <div className="w-full max-w-xl">
            <Availability
              headline="Provisioning may be delayed"
              down={['Provisioning']}
              up={['Sign-in', 'Access requests', 'Access reviews']}
              tone="info"
            />
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'headline', type: 'string', description: 'Short verdict above the lists.' },
            { name: 'down', type: 'string[]', description: 'Names that are down or degraded.' },
            { name: 'up', type: 'string[]', description: 'Names that still work. An empty list is omitted.' },
            { name: 'downLabel', type: 'string', default: "'Does not work'", description: 'Label over the down list.' },
            { name: 'upLabel', type: 'string', default: "'Works'", description: 'Label over the up list.' },
            { name: 'tone', type: "'info' | 'warning' | 'danger' | 'success'", default: "'warning'", description: 'Colour of the whole block.' },
            { name: 'note', type: 'string', description: 'One line after the lists — what happens next.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Keep the lists stacked. The reader goes down the page, not across a table.',
            'Write the headline as a sentence, not a count the lists already show.',
            'Put the next update in note, not another list of the same names.',
          ]}
          donts={[
            'Don’t split Does not work and Works into two columns.',
            'Don’t give each list its own colour — one surface, one tone.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { Availability } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
