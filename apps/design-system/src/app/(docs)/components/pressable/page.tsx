'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { IconTile, Pressable } from '@ds/components';

export default function PressableDocs() {
  const [picked, setPicked] = React.useState('manager');
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Pressable"
        description="A row, card or tile that is one button as a whole. It owns the focus ring, the hover, the corner and the selected outline; the content inside is yours."
      />

      <Section title="Row" description="No outline at rest, gray on hover. The chosen row takes the brand outline.">
        <Example label="Pick one">
          <div className="flex w-64 flex-col gap-1">
            {[
              ['manager', 'Manager Approval'],
              ['owner', 'Application Owner Approval'],
            ].map(([id, label]) => (
              <Pressable
                key={id}
                selected={picked === id}
                aria-current={picked === id ? 'true' : undefined}
                onClick={() => setPicked(id)}
                className="flex w-full items-center px-2.5 py-2 text-body-sm text-text-primary"
              >
                {label}
              </Pressable>
            ))}
          </div>
        </Example>
      </Section>

      <Section title="Card and dashed" description="A card on a canvas, and an empty place to fill.">
        <Example label="card raised · dashed">
          <div className="flex items-center gap-4">
            <Pressable look="card" corner="xl" raised className="flex w-64 items-center gap-3 px-4 py-3">
              <IconTile icon={<ShieldOutlined />} size="sm" tone="neutral" />
              <span className="text-body-sm-medium text-text-primary">Approval Policy</span>
            </Pressable>
            <Pressable look="dashed" corner="lg" className="flex items-center gap-1.5 px-4 py-3 text-body-sm-strong">
              <AddOutlined sx={{ fontSize: 16 }} /> Add Condition
            </Pressable>
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: "look", type: "'row' | 'card' | 'dashed' | 'plain' | 'stretched'", default: "'row'", description: "What is pressed. plain has no fill; stretched makes the nearest relative parent the target." },
            { name: "corner", type: "'none' | 'sm' | 'md' | 'lg' | 'xl' | 'pill'", default: "'md'", description: "none for a row that runs edge to edge." },
            { name: "selected", type: "boolean", description: "The chosen one of its group. Say it with aria-current or aria-pressed too." },
            { name: "accent", type: "string", default: "brand", description: "Outline color when selected, where the kind of thing has its own." },
            { name: "raised", type: "boolean", default: "false", description: "With card: a shadow on hover and while selected." },
            { name: "className", type: "string", description: "Layout only: size, padding, flex." },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={["Look first for a part already built: Nav List, Selectable List, Radio Card Group, Catalog Card.", "Put a second control beside it, outside the button."]}
          donts={["Don’t put a button or a link inside it.", "Don’t restyle its hover or outline with className."]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { Pressable } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
