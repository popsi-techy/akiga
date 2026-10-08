'use client';

import * as React from 'react';
import SyncOutlined from '@mui/icons-material/SyncOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import PersonAddOutlined from '@mui/icons-material/PersonAddOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { StatusChip, TimelineItem } from '@ds/components';

const events = [
  { icon: <SyncOutlined sx={{ fontSize: 18 }} />, tone: 'success' as const, title: 'Entitlement Fetch', meta: 'Aug 11, 2026 · 5:48 PM', ok: true },
  { icon: <PersonAddOutlined sx={{ fontSize: 18 }} />, tone: 'info' as const, title: 'Assigned Global Administrator to Liam Turner', meta: 'Catherine Brown · Aug 9, 2026 · 9:12 AM', ok: true },
  { icon: <CloseOutlined sx={{ fontSize: 18 }} />, tone: 'danger' as const, title: 'Group Fetch', meta: 'Aug 8, 2026 · 10:48 PM', ok: false },
];

export default function TimelineDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Timeline"
        description="A column of dated events, each with a state: a status-tinted node with an icon, a dashed connector between nodes, and whatever the feature puts beside it. Used by the SoD Review Timeline, the request lifecycle, automation execution history and an application's recent activity."
      />

      <Section title="Activity">
        <Example label="node icon = kind of event · tint = how it went">
          <ol className="m-0 w-full max-w-md list-none p-0">
            {events.map((e, i) => (
              <TimelineItem key={e.title} icon={e.icon} tone={e.tone} first={i === 0} last={i === events.length - 1}>
                <article className="rounded-lg bg-subtle px-3 py-2.5">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 truncate text-body-sm-strong text-text-primary">{e.title}</p>
                    <StatusChip intent={e.ok ? 'success' : 'danger'} label={e.ok ? 'Success' : 'Failed'} />
                  </div>
                  <p className="mt-0.5 text-caption text-text-secondary">{e.meta}</p>
                </article>
              </TimelineItem>
            ))}
          </ol>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'icon', type: 'ReactNode', description: 'What kind of event — 18px outlined glyph.' },
            { name: 'tone', type: "'success' | 'info' | 'warning' | 'danger' | 'caution' | 'neutral'", description: 'How it went. Neutral draws an untinted node for what has not happened yet.' },
            { name: 'first / last', type: 'boolean', description: 'No connector above the first node, none below the last.' },
            { name: 'ground', type: "'surface' | 'subtle'", default: "'surface'", description: 'The colour the rail sits on, so the node’s halo hides the connector behind it.' },
            { name: 'children', type: 'ReactNode', description: 'The event itself — the feature owns this part.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Render inside an <ol>, newest or oldest first, consistently.',
            'Let the icon say the kind of event and the tone say the outcome.',
            'Keep the card beside the node short: what happened, its status, who and when.',
          ]}
          donts={[
            'Don’t colour the card itself — the node carries the status.',
            'Don’t use it for a process with steps still to come; that is StepTracker.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { TimelineItem } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
