'use client';

import * as React from 'react';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import AltRouteOutlined from '@mui/icons-material/AltRouteOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { NoticeList } from '@ds/components';

export default function NoticeListDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Notice List"
        description="A status note about a short list of items: what they have in common, the items themselves, and what follows from them."
      />
      <Section title="Collapsible" description="Progressive: one quiet line with a summary, opened when the choice turns on it.">
        <Example label="neutral, collapsible">
          <NoticeList
            tone="neutral"
            collapsible
            icon={<AltRouteOutlined />}
            leadTitle="Assignment Methods"
            lead={
              <div className="flex items-center justify-between gap-3 text-body-sm">
                <span className="font-emphasis text-text-primary">Direct Assignment</span>
                <span className="text-caption text-text-secondary">Access Until Dec 31, 2026</span>
              </div>
            }
            title="Other Assignment Methods Granting This Access (2)"
            summary="1 Active · 1 Ended"
            items={[
              { id: 'tr', label: 'DevOps Access', icon: <LaptopOutlined />, tag: 'Technical Role', meta: 'Ended Nov 27, 2026', muted: true },
              { id: 'br', label: 'Cloud Engineer', icon: <BusinessOutlined />, tag: 'Business Role', meta: 'Access Until Mar 31, 2027' },
            ]}
          />
        </Example>
      </Section>
      <Section title="Paths that have ended" description="Under an access decision: the other paths that granted the access, and what Reject will do.">
        <Example label="info">
          <NoticeList
            title="This access was also granted through other paths that have ended"
            footer="These paths have ended, so rejecting removes this access."
            items={[
              { id: 'tr', label: 'DevOps Access', icon: <LaptopOutlined />, tag: 'Technical Role', meta: 'Ended Nov 27, 2026', muted: true },
              { id: 'br', label: 'Cloud Engineer', icon: <BusinessOutlined />, tag: 'Business Role', meta: 'Ended Nov 27, 2026', muted: true },
            ]}
          />
        </Example>
      </Section>
      <Section title="A path still live" description="A live row keeps full ink and says until when.">
        <Example label="info">
          <NoticeList
            title="This access is also granted through other paths"
            footer="Rejecting removes the direct assignment only. The access stays through Cloud Engineer until Mar 31, 2027."
            items={[
              { id: 'tr', label: 'DevOps Access', icon: <LaptopOutlined />, tag: 'Technical Role', meta: 'Ended Nov 27, 2026', muted: true },
              { id: 'br', label: 'Cloud Engineer', icon: <BusinessOutlined />, tag: 'Business Role', meta: 'Access Until Mar 31, 2027' },
            ]}
          />
        </Example>
      </Section>
      <Section title="Use cases">
        <DoDont
          dos={[
            'Inside a form, next to the choice the items inform.',
            'A handful of rows, each with a type chip and one fact on the right.',
            'A footer that says what follows: what the decision will actually do.',
          ]}
          donts={[
            'A long list. Use a DataTable.',
            'One sentence with no items. Use InfoBanner.',
            'A card with a header for this. The note belongs to the choice, not beside it.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { NoticeList } from '@ds/components';`}</Code>
        </p>
      </Section>
      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'title', type: 'string', description: 'One sentence naming what the rows have in common.' },
            { name: 'items', type: 'NoticeListItem[]', description: '{ id, label, icon?, tag?, meta?, muted? }. muted greys a row that no longer applies.' },
            { name: 'footer', type: 'ReactNode', description: 'What follows from the rows.' },
            { name: 'tone', type: "'neutral' | 'info' | 'warning'", default: "'info'", description: 'neutral = quiet context; info / warning = a note that must be read.' },
            { name: 'collapsible', type: 'boolean', default: 'false', description: 'One line that opens to the rows.' },
            { name: 'defaultOpen', type: 'boolean', default: 'false', description: '(collapsible) Open at first.' },
            { name: 'summary', type: 'ReactNode', description: '(collapsible) A short fact on the right of the closed line.' },
            { name: 'icon', type: 'ReactNode', description: 'Replaces the tone’s icon before the title.' },
            { name: 'lead', type: 'ReactNode', description: 'Always visible, in a white row above the title; with collapsible, only the rows open and close.' },
            { name: 'leadTitle', type: 'string', description: '(with lead) Heading above the lead, with the icon.' },
          ]}
        />
      </Section>
    </>
  );
}
