'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Skeleton } from '@ds/components';

export default function SkeletonDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Skeleton"
        description="A quiet placeholder block for content that is still loading. Compose the real layout from it — a title, a tab strip, cards — so the page shows where things will be instead of a blank area."
      />

      <Section title="A detail page loading" description="Avatar, title and subtitle, a tab strip, then two cards — the geometry of the page that is about to appear.">
        <Example label="radius='md' · default · radius='lg'">
          <div className="w-[520px] space-y-4">
            <div className="flex items-center gap-3">
              <Skeleton width={40} height={40} radius="md" />
              <div className="space-y-2">
                <Skeleton width={200} height={18} />
                <Skeleton width={260} height={12} />
              </div>
            </div>
            <div className="flex gap-5">
              {[64, 64, 48, 88].map((w, i) => (
                <Skeleton key={i} width={w} height={12} />
              ))}
            </div>
            <div className="grid grid-cols-2 gap-4">
              <Skeleton height={120} radius="lg" />
              <Skeleton height={120} radius="lg" />
            </div>
          </div>
        </Example>
      </Section>

      <Section title="Use cases">
        <DoDont
          dos={[
            'A page or panel whose data loads after mount — draw its outline.',
            'Match the real geometry: text lines short and thin, cards at their real height.',
          ]}
          donts={[
            'A blank area while loading — it reads as broken.',
            'A spinner for a whole page; save spinners for a single action in progress.',
            'One large block for everything — it says nothing about what is coming.',
          ]}
        />
        <Code>{`import { Skeleton } from '@ds/components';`}</Code>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'width', type: 'number | string', default: "'100%'", description: 'A number is px.' },
            { name: 'height', type: 'number | string', default: '16', description: 'A number is px.' },
            { name: 'radius', type: "'sm' | 'md' | 'lg' | 'full'", default: "'sm'", description: 'Text lines sm, cards lg, avatars full or md.' },
            { name: 'className', type: 'string', description: 'Extra classes.' },
          ]}
        />
      </Section>
    </>
  );
}
