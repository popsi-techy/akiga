'use client';

import * as React from 'react';
import Sync from '@mui/icons-material/Sync';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Button, LastRunBar, StatusChip } from '@ds/components';

export default function LastRunBarDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Last Run Bar"
        description="When a job last ran, how it went, and the action that runs it again — one bar for syncs, uploads and correlation runs, so they never drift apart."
      />

      <Section title="States">
        <Example label="succeeded · failed · never run">
          <div className="flex w-full flex-col gap-3">
            <LastRunBar
              label="Last sync"
              time={{ iso: '2026-09-29T12:41:00.000Z', text: 'Sep 29, 2026 · 12:41 PM' }}
              status={<StatusChip intent="success" label="Success" />}
              action={<Button size="xs" startIcon={<Sync sx={{ fontSize: 16 }} />}>Sync now</Button>}
            />
            <LastRunBar
              label="Last run"
              time={{ iso: '2026-09-29T12:41:00.000Z', text: 'Sep 29, 2026 · 12:41 PM' }}
              status={<StatusChip intent="danger" label="Failed" />}
              action={<Button variant="secondary" size="xs" startIcon={<Sync sx={{ fontSize: 16 }} />}>Run correlation</Button>}
            />
            <LastRunBar label="Last run" emptyText="No rule configured" />
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'label', type: 'string', description: '"Last sync", "Last upload", "Last run".' },
            { name: 'time', type: '{ iso; text }', description: 'When it last ran; omit when it never has.' },
            { name: 'status', type: 'ReactNode', description: 'How it went — normally a StatusChip.' },
            { name: 'emptyText', type: 'string', default: "'Never run'", description: 'Read when there is no time.' },
            { name: 'action', type: 'ReactNode', description: 'The action on the right — a size="xs" Button, so every bar is the same height.' },
            { name: 'ariaLabel', type: 'string', description: 'Accessible summary of the reading.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={['Use it for every "last run" reading — sync, upload, correlation.', 'Format the time with lib/datetime before passing it.']}
          donts={['Don’t hand-roll a band; that is how two pages ended up with different corners and clocks.', 'Don’t show a chip for "never run" — it is not a status.']}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { LastRunBar } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
