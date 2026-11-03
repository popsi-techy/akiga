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
        description="What is down, then what still works. A hairline inventory: a headline, a lede, and one stacked list. Each name carries a state light."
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
              note="Sign-in and reviews continue as usual."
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
            { name: 'downLabel', type: 'string', default: "'Does not work'", description: 'Quiet caption over the down list.' },
            { name: 'upLabel', type: 'string', default: "'Works'", description: 'Quiet caption over the up list.' },
            {
              name: 'tone',
              type: "'info' | 'warning' | 'danger' | 'success'",
              default: "'warning'",
              description: 'Kept for callers. State lives on each row, not on the panel.',
            },
            { name: 'note', type: 'string', description: 'Lede under the headline — what happens next.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Keep the lists stacked. The reader goes down the page, not across a table.',
            'Let the mark on the row carry state. Do not wash the panel.',
            'Write the headline as a sentence; put the next update in note.',
          ]}
          donts={[
            'Don’t split Does not work and Works into two columns.',
            'Don’t give each list its own coloured pane.',
            'Don’t use warning yellow as a 6px state light — it fails 3:1 on white.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { Availability } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
