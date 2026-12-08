'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { SplitButton, useToast, type MenuActionItem } from '@ds/components';

export default function SplitButtonDocs() {
  const toast = useToast();
  const items: MenuActionItem[] = [
    { group: 'Access', label: 'Add Parent', description: 'An entitlement that gives access to this one.', onClick: () => toast.info('Add Parent') },
    { group: 'Prerequisites', label: 'Add Requirement', description: 'Must be held before this one can be granted.', onClick: () => toast.info('Add Requirement') },
    { group: 'Prerequisites', label: 'Add Held-Together Link', description: 'Must be held together with this one.', onClick: () => toast.info('Add Held-Together Link') },
  ];

  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Split Button"
        description="The action most people want, with its alternatives one click away. The label runs the main action; the caret beside it opens a menu of the other actions of the same kind."
      />

      <Section title="Variants" description="Primary for the page's main action, secondary beside another primary.">
        <Example label="Primary">
          <SplitButton label="Add Child" startIcon={<AddOutlined />} onClick={() => toast.info('Add Child')} items={items} />
        </Example>
        <Example label="Secondary">
          <SplitButton variant="secondary" label="Add Child" startIcon={<AddOutlined />} onClick={() => toast.info('Add Child')} items={items} />
        </Example>
        <Example label="Unavailable">
          <SplitButton label="Add Child" startIcon={<AddOutlined />} onClick={() => {}} items={items} disabled />
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'label, onClick', type: 'string, () => void', description: 'The main action, run on a click of the label.' },
            { name: 'items', type: 'MenuActionItem[]', description: 'The other actions, in the caret’s menu. Groups and descriptions as on Menu.' },
            { name: 'startIcon', type: 'ReactNode', description: 'Icon before the label.' },
            { name: 'menuLabel', type: 'string', default: '`More ${label} options`', description: 'Accessible name of the caret.' },
            { name: 'variant', type: "'primary' | 'secondary'", default: "'primary'", description: 'As on Button.' },
            { name: 'size', type: 'ButtonSize', default: "'sm'", description: 'As on Button.' },
            { name: 'disabled', type: 'boolean', description: 'Both halves unavailable.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Put the common case on the label and its variants in the menu.',
            'Keep the menu to actions of the same kind as the label.',
          ]}
          donts={[
            'Do not use it when no option is the default; use a Button that opens a Menu.',
            'Do not repeat the main action in the menu.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { SplitButton } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
