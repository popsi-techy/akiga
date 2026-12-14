'use client';

import * as React from 'react';
import { PageHeader, Section, Example, PropsTable, DoDont } from '@/components/docs/primitives';
import { PathTrail } from '@ds/components';

const s = (label: string) => ({ id: label, label });

export default function PathTrailDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Path Trail"
        description="A chain of records between two ends. Inline it shows the whole chain at caption size; as a summary it shows a few words with the chain on hover, so a deep path never stretches a row."
      />
      <Section title="Examples">
        <Example label="Inline, under a name">
          <div className="w-72">
            <PathTrail steps={[s('Finance Admin'), s('Payments Approver')]} />
          </div>
        </Example>
        <Example label="Summary in a table cell, with ends (more than two steps collapse)">
          <PathTrail
            mode="summary"
            label="4 Children in Between"
            from={s('Global Admin')}
            to={s('Invoice Viewer')}
            steps={[s('Finance Admin'), s('Payments Approver'), s('Ledger Editor'), s('Report Reader')]}
            cardTitle="Inheritance Path"
            cardNote="Each passes on the next. Removing any link in the path removes it."
          />
        </Example>
      </Section>
      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'steps', type: 'PathStep[]', description: 'The steps between the ends, in order.' },
            { name: 'mode', type: "'inline' | 'summary'", default: "'inline'", description: 'Whole chain on one line, or words with the chain on hover.' },
            { name: 'label', type: 'string', description: 'Summary: the words in the cell.' },
            { name: 'from / to', type: 'PathStep', description: 'Summary: the ends, strong with a brand dot.' },
            { name: 'cardTitle / cardNote', type: 'string', description: 'Summary: caption heading and the note under the chain.' },
            { name: 'prefix', type: 'string', default: "'via'", description: 'Inline: the word before the chain.' },
          ]}
        />
      </Section>
      <Section title="Guidelines">
        <DoDont dos={['Use summary in table cells.', 'Name the cell in domain words, e.g. "2 Children in Between".']} donts={['Do not let a chain wrap a table row.', 'Do not hand-build chevron breadcrumbs for record chains.']} />
      </Section>
    </>
  );
}
