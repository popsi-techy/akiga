'use client';

import * as React from 'react';
import { PageHeader, Section, PropsTable, DoDont } from '@/components/docs/primitives';

const ROWS = Array.from({ length: 24 }, (_, i) => `Entitlement ${i + 1}`);

export default function ScrollbarOverlayDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Scrollbar Overlay"
        description="The scrollbar for every region that scrolls. A thin bar shows while the pointer is in the region, and widens into a full one with a track and arrows when the pointer reaches it. It floats over the region, so content never moves."
      />

      <Section
        title="In a region"
        description="Point at a list, then at its edge. Drag the bar, click the track for a page, or hold an arrow."
      >
        <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
          <ul className="ds-scroll h-56 overflow-y-auto rounded-lg border border-border bg-surface px-4 py-2">
            {ROWS.map((r) => (
              <li key={r} className="py-2 text-body-sm text-text-primary">
                {r}
              </li>
            ))}
          </ul>
          <div className="ds-scroll h-56 overflow-auto rounded-lg border border-border bg-surface px-4 py-2">
            {ROWS.map((r) => (
              <p key={r} className="w-max py-2 text-body-sm text-text-primary">
                {r} grants read access to the shared folder, its archive and every report filed under it this year
              </p>
            ))}
          </div>
        </div>
      </Section>

      <Section title="Region attributes" description="ScrollbarOverlay takes no props. It is mounted once, in the root layout.">
        <PropsTable
          rows={[
            { name: 'className="ds-scroll"', type: 'class', description: 'Hides the native bar and gives the region this one. Required on every region that scrolls.' },
            { name: 'data-scrollbar', type: "'inverse'", description: 'Light bar for a dark surface, such as the navigation.' },
            { name: 'data-scrollbar-top', type: 'number', default: '0', description: 'Pixels to start the bar lower, clear of a control on the same edge.' },
          ]}
        />
      </Section>

      <Section title="Accessibility">
        <p className="text-body text-text-secondary">
          Regions keep their native wheel, touch and keyboard scrolling. The bar is hidden from screen readers and is not a tab
          stop, because it only repeats what the keyboard already does. Scrolling from the keyboard shows it while it moves.
        </p>
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Put .ds-scroll on the element that scrolls, not on a wrapper.',
            'Let it float. Content needs no extra padding for it.',
          ]}
          donts={[
            'Do not style a native scrollbar on a region.',
            'Do not mount a second one. The root layout already has it.',
          ]}
        />
      </Section>
    </>
  );
}
