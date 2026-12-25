'use client';

import * as React from 'react';

import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { DisclosureHeader } from '@ds/components';

export default function DisclosureHeaderDocs() {
  const [open, setOpen] = React.useState(false);
  const [checks, setChecks] = React.useState(false);
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Disclosure Header"
        description="The full-width row that opens and closes what is under it. The whole row is the target, and the chevron turns."
      />

      <Section title="In a frame" description="The frame and the body belong to the caller.">
        <Example label="Chevron at the end">
          <div className="w-96 overflow-hidden rounded-lg border border-border bg-surface">
            <DisclosureHeader open={open} onToggle={() => setOpen(!open)} controls="policies-demo">
              <span className="min-w-0 flex-1 text-body-sm-medium text-text-primary">Birthright Policies (2)</span>
            </DisclosureHeader>
            {open && (
              <p id="policies-demo" className="border-t border-border px-4 py-3 text-body-sm text-text-secondary">
                Engineering Baseline, All Employees
              </p>
            )}
          </div>
        </Example>
        <Example label="Chevron at the start, for a small show and hide line">
          <div className="w-96 overflow-hidden rounded-lg border border-border bg-surface">
            <DisclosureHeader
              open={checks}
              onToggle={() => setChecks(!checks)}
              chevron="start"
              className="gap-1.5 px-4 py-2 text-caption-medium text-text-secondary"
            >
              {checks ? 'Hide Checks' : 'Show Checks (4)'}
            </DisclosureHeader>
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: "open", type: "boolean", description: "Whether what is under it shows. Required." },
            { name: "onToggle", type: "() => void", description: "Called on click. Required." },
            { name: "controls", type: "string", description: "The id of the region it opens." },
            { name: "ariaLabel", type: "string", description: "Names the row when its content does not." },
            { name: "chevron", type: "'start' | 'end'", default: "'end'", description: "start for a small Show line." },
            { name: "corner", type: "'none' | 'md' | 'lg'", default: "'none'", description: "Match the frame around it." },
            { name: "outlined", type: "boolean", default: "false", description: "Its own outline and white ground, for a row outside a frame." },
            { name: "align", type: "'center' | 'start'", default: "'center'", description: "start keeps the chevron on the first line when the content runs to several." },
            { name: "className", type: "string", description: "Layout only: padding, gap, grid." },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={["Use it when the card or list draws its own frame.", "Say how many things are inside: “Birthright Policies (2)”."]}
          donts={["Don’t use it for a section that can be its own bordered card. That is Accordion.", "Don’t put a button inside it."]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { DisclosureHeader } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
