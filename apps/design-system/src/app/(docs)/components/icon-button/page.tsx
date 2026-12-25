'use client';

import * as React from 'react';
import EditOutlined from '@mui/icons-material/EditOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { IconButton, Menu } from '@ds/components';

export default function IconButtonDocs() {
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Icon Button"
        description="An action shown as a bare icon, with a round gray disc on hover. Its label is required: it names the button for a screen reader and is its tooltip."
      />

      <Section title="Sizes">
        <Example label="xs 24px · sm 28px · md 32px">
          <div className="flex items-center gap-3">
            <IconButton size="xs" label="Edit Location" icon={<EditOutlined />} />
            <IconButton label="Edit Location" icon={<EditOutlined />} />
            <IconButton size="md" label="Edit Location" icon={<EditOutlined />} />
            <IconButton label="Edit Location" icon={<EditOutlined />} disabled tooltip="Location comes from Workday" />
          </div>
        </Example>
      </Section>

      <Section title="Tones and floating" description="A bin turns red on hover. An ⓘ in a line of text is link blue. Floating is for a button on a card's corner or an edge.">
        <Example label="tone danger · tone link · floating">
          <div className="flex items-center gap-3">
            <IconButton tone="danger" label="Remove Condition" icon={<DeleteOutline />} />
            <IconButton size="xs" tone="link" label="View Policies" icon={<InfoOutlined />} />
            <IconButton size="xs" floating tone="danger" label="Delete Block" icon={<CloseOutlined />} />
          </div>
        </Example>
      </Section>

      <Section title="Beside a menu" description="Menu's ⋮ trigger is this component, so the two line up.">
        <Example label="Reassign, then more actions">
          <div className="flex items-center">
            <IconButton label="Reassign Reviewer" icon={<ManageAccountsOutlined />} />
            <Menu ariaLabel="More reviewer actions" items={[{ label: 'Remove Reviewer', danger: true }]} />
          </div>
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'label', type: 'string', description: 'What the button does. Accessible name and tooltip. Required.' },
            { name: 'icon', type: 'ReactNode', description: 'An outlined MUI icon. The button sizes it.' },
            { name: 'size', type: "'xs' | 'sm' | 'md'", default: "'sm'", description: 'xs beside a heading or value, sm in rows and headers, md in a toolbar.' },
            { name: 'tooltip', type: 'string | false', default: 'the label', description: 'Shorter tooltip text, or false when the click opens something at once.' },
            { name: 'tone', type: "'neutral' | 'danger' | 'link'", default: "'neutral'", description: 'danger is red on hover; link is link blue, for an ⓘ in a line of text.' },
            { name: 'floating', type: 'boolean', default: 'false', description: 'A white disc with an outline and a shadow, for a corner or an edge.' },
            { name: 'disabled', type: 'boolean', default: 'false', description: 'Looks unavailable but keeps focus, so the tooltip can say why.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={['Name the thing in the label: “Reassign Reviewer”, not “Reassign”.', 'Use it for an action the icon makes plain: edit, reassign, help.']}
          donts={[
            'Don’t use it beside labeled buttons. That is Button with iconOnly, which has a border.',
            'Don’t use it to remove or clear. That is Dismiss Button.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { IconButton } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
