import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Button, Spinner } from '@ds/components';

export default function SpinnerDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Spinner"
        description="Something is running and its end is not known yet."
      />

      <Section title="Sizes">
        <Example label="lg alone in an area, over one line of text">
          <div className="flex flex-col items-center gap-3">
            <Spinner size="lg" />
            <p className="text-body-sm text-text-secondary">Opening resolution workspace…</p>
          </div>
        </Example>
        <Example label="sm beside text">
          <span className="flex items-center gap-2 text-body-sm text-text-secondary">
            <Spinner />
            Checking the connection…
          </span>
        </Example>
        <Example label="In a button, use the button's own loading">
          <Button loading>Running…</Button>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'size', type: "'sm' | 'lg'", default: "'sm'", description: '16px beside text, or 32px on its own.' },
            { name: 'tone', type: "'brand' | 'inherit'", default: "'brand'", description: 'inherit takes the color of the text around it.' },
            { name: 'label', type: 'string', description: 'Accessible name, when no visible text says what is running.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={['Say what is happening beside or under it.', 'Use Skeleton when the shape of the content is known.', 'Use Job Progress when there are steps or a percentage.']}
          donts={['Don’t put a Spinner in a button. Set loading on the button.', 'Don’t show it for work that finishes at once.']}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { Spinner } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
