'use client';

import * as React from 'react';
import { PageHeader, Section as DocSection, Example, PropsTable, DoDont } from '@/components/docs/primitives';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import { Button, Drawer, Input, Section, StatusChip, TextAction } from '@ds/components';

export default function SectionDocs() {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Section"
        description="The one way to title a group of content: a heading, an optional action and description, and the content under it. Its spacing is fixed by the layout rules, so no screen picks its own (ADR-0052, ADR-0053)."
      />

      <DocSection title="Panel sections" description="In drawers, modals and card sub-sections. 13px heading, 8px to the content (half its 18px line height).">
        <Example label="Plain: grouped by space, no border">
          <div className="w-full max-w-md">
            <Section title="Change Summary" action={<TextAction icon={<ExpandMoreOutlined />} onClick={() => {}}>Show Details</TextAction>}>
              <p className="text-body-sm text-text-secondary">Account bob.smith was granted Tenant Admin in Salesforce.</p>
            </Section>
          </div>
        </Example>
        <Example label="Boxed: only for rows or a table (rows bring their own 40px padding)">
          <div className="w-full max-w-md">
            <Section title="Changes (2)" boxed>
              {['bob.smith was granted Tenant Admin', 'Data Export Admin was created'].map((t) => (
                <div key={t} className="flex items-center justify-between border-b border-border px-3 py-2.5 text-body-sm last:border-b-0">
                  {t}
                  <StatusChip intent="warning" label="Pending" />
                </div>
              ))}
            </Section>
          </div>
        </Example>
      </DocSection>

      <DocSection title="Page sections" description="On a page. 16px heading, 12px to the content (half its 24px line height).">
        <Example label="Page level with a description">
          <Section level="page" title="Detection" description="Which changes made outside IGA are held for review.">
            <div className="max-w-sm">
              <Input placeholder="Enter a name e.g. Daily Detection" />
            </div>
          </Section>
        </Example>
      </DocSection>

      <DocSection title="In a drawer" description="Pass sections straight to the body. The body spaces them 16px apart; never add your own space-y.">
        <Example label="Drawer body as the stack">
          <Button variant="secondary" onClick={() => setOpen(true)}>Open Drawer</Button>
          <Drawer open={open} onClose={() => setOpen(false)} title="Resolve Out-of-Band Change">
            <Section title="Change Summary">
              <p className="text-body-sm text-text-secondary">Account bob.smith was granted Tenant Admin.</p>
            </Section>
            <Section title="Decision">
              <p className="text-body-sm text-text-secondary">Accept keeps the change; Revert sets it back.</p>
            </Section>
          </Drawer>
        </Example>
      </DocSection>

      <DocSection title="Props">
        <PropsTable
          rows={[
            { name: 'title', type: 'ReactNode', description: 'The heading. Title Case, a noun phrase.' },
            { name: 'level', type: "'panel' | 'page'", default: "'panel'", description: 'panel: text-body-sm-strong h3, 8px gap. page: text-h5 h2, 12px gap.' },
            { name: 'action', type: 'ReactNode', description: 'Right-aligned control on the heading line.' },
            { name: 'description', type: 'ReactNode', description: 'One short sentence saying what the section is for.' },
            { name: 'boxed', type: 'boolean', default: 'false', description: 'Bordered list frame (12px corner, no padding). Only for rows or a table.' },
            { name: 'id', type: 'string', description: 'Heading id for aria-labelledby. Generated when omitted.' },
          ]}
        />
      </DocSection>

      <DocSection title="Guidelines">
        <DoDont
          dos={['Use it for every titled group in a drawer, modal or page.', 'Let the Drawer or Modal body space sections; pass them as direct children.', 'Box it only when the content is rows or a table.']}
          donts={['Do not write a local Section or SectionHeading helper.', 'Do not wrap sections in space-y-* or add margins between them.', 'Do not box a section just to separate it; the space and heading do that.']}
        />
      </DocSection>
    </>
  );
}
