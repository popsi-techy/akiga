'use client';

import * as React from 'react';
import PeopleOutlined from '@mui/icons-material/PeopleOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import AssignmentOutlined from '@mui/icons-material/AssignmentOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Button, Card, EmptyState } from '@ds/components';

export default function EmptyStateDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Empty State"
        description="What a card or panel shows when it has nothing to show: an outlined icon in a ringed grey disc, one sentence, and optionally a second line and an action. It centres itself in the space it is given, so an empty card keeps its height."
      />

      <Section title="In a card">
        <Example label="title only · with description · with action">
          <div className="grid w-full gap-4 md:grid-cols-3">
            <Card title="Account classification">
              <EmptyState icon={<PeopleOutlined />} title="No accounts are linked to an identity yet." />
            </Card>
            <Card title="Recent activity">
              <EmptyState
                icon={<HistoryOutlined />}
                title="No activity yet."
                description="Syncs and access changes appear here as they happen."
              />
            </Card>
            <Card title="Submitted access requests">
              <EmptyState
                icon={<AssignmentOutlined />}
                title="No requests submitted."
                action={<Button variant="secondary" size="xs">New request</Button>}
              />
            </Card>
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'icon', type: 'ReactNode', description: 'An outlined MUI icon naming what would be here.' },
            { name: 'title', type: 'string', description: 'One sentence: what is not here yet.' },
            { name: 'description', type: 'string', description: 'Optional second line: why, or what makes it appear.' },
            { name: 'action', type: 'ReactNode', description: 'Optional action — usually a secondary Button.' },
            { name: 'size', type: "'sm' | 'md'", default: "'sm'", description: 'sm for a card in a grid; md for a page or large panel.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Pick the icon for the thing that is missing — people for accounts, a shield for entitlements.',
            'Write the title for this case, not a generic "No data available".',
            'Offer an action only when the reader can fix the emptiness from here.',
          ]}
          donts={[
            'Don’t draw an empty chart or table — show this instead.',
            'Don’t use a filled or coloured icon; the illustration stays quiet.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { EmptyState } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
