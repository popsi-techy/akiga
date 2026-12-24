'use client';

import * as React from 'react';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Accordion, Button, StatusChip, TextAction } from '@ds/components';

const ROWS = [
  { name: 'Version 5', status: 'Draft', note: 'Adds a manager notification after access is assigned.' },
  { name: 'Version 4', status: 'Draft', note: 'Sends the welcome email one day later.' },
  { name: 'Version 2', status: 'Inactive', note: 'Added the wait for the Okta user before assigning access.' },
];

export default function AccordionDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Accordion"
        description="One section that opens in place. The header is always visible and says what is inside; the body shows only when the reader asks for it."
      />
      <Section title="Secondary records" description="Below the content a page is about, for the records a reader goes looking for. Collapsed by default.">
        <Example label="padding none, a list inside">
          <Accordion
            icon={<HistoryOutlined />}
            title="Other Versions"
            count={ROWS.length}
            description="Drafts and versions that ran before. Activating one replaces Version 3."
            summary={
              <>
                <StatusChip intent="warning" label="2 Drafts" />
                <StatusChip intent="neutral" label="1 Inactive" />
              </>
            }
            padding="none"
          >
            <ul className="space-y-2 bg-subtle p-3">
              {ROWS.map((r) => (
                <li key={r.name} className="flex items-center gap-4 rounded-md border border-border-subtle bg-surface px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-body-sm-medium text-text-primary">{r.name}</span>
                      <StatusChip intent={r.status === 'Draft' ? 'warning' : 'neutral'} label={r.status} />
                    </div>
                    <p className="mt-0.5 truncate text-caption text-text-secondary">{r.note}</p>
                  </div>
                  <Button variant="secondary" size="sm">
                    Activate
                  </Button>
                </li>
              ))}
            </ul>
          </Accordion>
        </Example>
      </Section>
      <Section title="Open at first" description="defaultOpen for a section the reader usually needs.">
        <Example label="padding md">
          <Accordion title="Advanced Settings" description="Retries, timeouts and logging." defaultOpen>
            <p className="text-body-sm text-text-secondary">Section content.</p>
          </Accordion>
        </Example>
      </Section>
      <Section title="With an action" description="action for one link about the whole section. It shows while the row is closed, and clicking it does not open the row.">
        <Example label="action">
          <Accordion title="Finance SoD Policy" description="3 Rules Violated" summary={<StatusChip intent="warning" label="Pending" />} action={<TextAction href="/components/accordion">View Violation</TextAction>}>
            <p className="text-body-sm text-text-secondary">Section content.</p>
          </Accordion>
        </Example>
      </Section>
      <Section title="Inside a card" description="ground='subtle' for a group whose rows are white cards of their own.">
        <Example label="ground subtle">
          <Accordion ground="subtle" padding="none" title="Failed" summary="1 task" defaultOpen>
            <div className="px-3 pb-3">
              <p className="rounded-md border border-border-subtle bg-surface px-4 py-3 text-body-sm text-text-primary">PowerUserAccess</p>
            </div>
          </Accordion>
        </Example>
      </Section>
      <Section title="Use cases">
        <DoDont
          dos={[
            'History, archives and other records that belong on the page but not in its first view.',
            'A count and a summary in the header, so the reader knows what is inside before opening it.',
            'The whole header as the toggle.',
          ]}
          donts={[
            'The content the page is about. Show it.',
            'Peer sections of a page. Use Tabs.',
            'A note inside a form about a few items. Use NoticeList.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { Accordion } from '@ds/components';`}</Code>
        </p>
      </Section>
      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'title', type: 'string', description: 'What the section holds.' },
            { name: 'count', type: 'number', description: 'Shown as "Title (n)".' },
            { name: 'description', type: 'ReactNode', description: 'One line under the title.' },
            { name: 'icon', type: 'ReactNode', description: 'An outlined MUI icon, set in a neutral IconTile.' },
            { name: 'summary', type: 'ReactNode', description: 'A short fact on the right of the header.' },
            { name: 'action', type: 'ReactNode', description: 'One link or action for the whole section, beside the chevron. Clicking it does not open the row.' },
            { name: 'defaultOpen', type: 'boolean', default: 'false', description: 'Open at first (uncontrolled).' },
            { name: 'open / onOpenChange', type: 'boolean / (open) => void', description: 'Controlled open state.' },
            { name: 'padding', type: "'none' | 'md'", default: "'md'", description: 'none for a table or list that runs edge to edge.' },
            { name: 'ground', type: "'surface' | 'subtle'", default: "'surface'", description: 'subtle is grey and unframed, for a group inside a white card.' },
          ]}
        />
      </Section>
    </>
  );
}
