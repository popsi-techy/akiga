'use client';

import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { InfoBanner } from '@ds/components';

export default function InfoBannerDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Info Banner"
        description="A note that is always in view, in a status color: what a reader needs to know before going on."
      />

      <Section title="Inline">
        <Example label="One sentence">
          <InfoBanner description="If any of your profile information is incorrect, contact your administrator." />
        </Example>
        <Example label="A title and a link">
          <InfoBanner
            tone="warning"
            title="Sync Is Paused"
            description="Accounts created since December 20 are not listed yet."
            actionLabel="View Schedule"
            onAction={() => {}}
          />
        </Example>
      </Section>

      <Section title="Stacked" description="For a note that is the content, such as a report insight. The description is never cut.">
        <Example label="layout stacked">
          <InfoBanner
            layout="stacked"
            title="Three Reviewers Hold Most of the Open Items"
            description="Emily Davis, Liam Chen and Priya Nair hold 64 of the 90 open items. Reassigning some of them would help the campaign finish on time."
          />
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'title', type: 'string', description: 'Bold lead-in. Omit it for a one-sentence note.' },
            { name: 'description', type: 'ReactNode', description: 'The note. Two lines at most when inline.' },
            { name: 'tone', type: "'info' | 'warning' | 'danger' | 'success' | …", default: "'info'", description: 'Status color of the note.' },
            { name: 'actionLabel, onAction', type: 'string, () => void', description: 'A link under the note.' },
            { name: 'action', type: 'ReactNode', description: 'A button instead of the link.' },
            { name: 'layout', type: "'inline' | 'stacked'", default: "'inline'", description: 'stacked puts the title on its own line and shows the full text.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={['Use one note for several locked fields, instead of an icon on each.', 'Say what is true, and suggest the next step.']}
          donts={['Don’t stack several notes on one page.', 'Don’t confirm a finished action with it. That is a Toast.']}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { InfoBanner } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
