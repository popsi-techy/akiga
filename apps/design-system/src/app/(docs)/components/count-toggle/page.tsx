'use client';

import * as React from 'react';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont } from '@/components/docs/primitives';
import { CountToggle } from '@ds/components';

export default function CountToggleDocs() {
  const [a, setA] = React.useState(false);
  const [b, setB] = React.useState(true);
  const [c, setC] = React.useState(false);
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Count Toggle"
        description="A round count that shows or hides what it counts, such as the next level of a graph. The minimum width equals the height, so one digit is a circle."
      />
      <Section title="Examples">
        <Example label="Closed, open, dashed, too many">
          <div className="flex items-center gap-4">
            <CountToggle count={3} open={a} onToggle={() => setA(!a)} label="Show 3 children of Admin" />
            <CountToggle count={12} open={b} onToggle={() => setB(!b)} label="Hide 12 children of Admin" />
            <CountToggle count={2} open={c} onToggle={() => setC(!c)} variant="dashed" size="sm" icon={<LinkOutlined sx={{ fontSize: 12 }} />} label="Show 2 dependencies of Admin" />
            <CountToggle count={1240} open={false} onToggle={() => {}} tooMany label="1,240 children of Admin are too many to draw." />
          </div>
        </Example>
      </Section>
      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'count, open, onToggle', type: 'number, boolean, () => void', description: 'What it counts and whether it is shown.' },
            { name: 'label', type: 'string', description: 'Accessible name and tooltip describing the result.' },
            { name: 'variant', type: "'solid' | 'dashed'", default: "'solid'", description: 'Dashed for links that grant nothing (dependencies).' },
            { name: 'size', type: "'sm' | 'md'", default: "'md'", description: '20px or 24px tall.' },
            { name: 'icon', type: 'ReactNode', description: 'Small 12px icon before the count.' },
            { name: 'tooMany', type: 'boolean', default: 'false', description: 'Too many to show; does nothing, says where to look.' },
            { name: 'decorative', type: 'boolean', default: 'false', description: 'Look only, not a button, e.g. in a Legend.' },
            { name: 'className', type: 'string', description: 'Positioning only, e.g. on a card edge.' },
          ]}
        />
      </Section>
      <Section title="Guidelines">
        <DoDont dos={['Write the label as the result: "Show 3 children of Admin".']} donts={['Do not hand-roll count pills on canvases.', 'Do not use it for a plain count that does nothing; that is text.']} />
      </Section>
    </>
  );
}
