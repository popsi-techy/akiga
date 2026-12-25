'use client';

import EditOutlined from '@mui/icons-material/EditOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import { PageHeader, Section, Example, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { Avatar, Menu, Button, useToast } from '@ds/components';

export default function MenuDocs() {
  const toast = useToast();
  const items = [
    { label: 'Edit', icon: <EditOutlined sx={{ fontSize: 18 }} />, onClick: () => toast.info('Edit.') },
    { label: 'Duplicate', icon: <ContentCopyOutlined sx={{ fontSize: 18 }} />, onClick: () => toast.info('Duplicated.'), divider: true },
    { label: 'Delete', icon: <DeleteOutline sx={{ fontSize: 18 }} />, danger: true, onClick: () => toast.error('Deleted.') },
  ];
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Menu"
        description="A dropdown action menu — the ⋮ row-actions pattern. Extended from MUI Menu. Danger items render in the danger color; it stops click propagation so it works inside clickable table rows."
      />

      <Section title="Default (⋮ trigger)">
        <Example label="row actions with a danger item">
          <Menu items={items} />
        </Example>
      </Section>

      <Section title="Custom trigger">
        <Example label="any element as the trigger">
          <Menu trigger={<Button variant="secondary" size="sm">Actions ▾</Button>} items={items} />
        </Example>
      </Section>

      <Section title="With a header">
        <Example label="header says whose menu it is; it is not an item">
          <Menu
            width={264}
            trigger={<Button variant="secondary" size="sm">Account ▾</Button>}
            header={
              <div className="flex items-center gap-2.5">
                <Avatar name="Amelia Ford" size="md" kind="person" />
                <div className="min-w-0">
                  <div className="truncate text-body-sm-strong text-text-primary">Amelia Ford</div>
                  <div className="truncate text-caption text-text-secondary">amelia.ford@acme.com</div>
                </div>
              </div>
            }
            items={items}
          />
        </Example>
      </Section>

      <Section title="Grouped, with descriptions">
        <Example label="items[].group puts a heading over each run of items">
          <Menu
            trigger={<Button size="sm">Add Link ▾</Button>}
            items={[
              { group: 'Hierarchy', label: 'Add Child', description: 'Holders of this entitlement inherit it', onClick: () => toast.info('Add Child.') },
              { group: 'Hierarchy', label: 'Add Parent', description: 'Holders of it inherit this entitlement', onClick: () => toast.info('Add Parent.') },
              { group: 'Dependencies', label: 'Add Prerequisite', description: 'Holders of this entitlement must also hold it', onClick: () => toast.info('Add Prerequisite.') },
              { group: 'Dependencies', label: 'Add Paired Entitlement', description: 'Assigned and revoked together with it', onClick: () => toast.info('Add Paired Entitlement.') },
            ]}
          />
        </Example>
      </Section>

      <Section title="Searchable">
        <Example label="searchable puts a search field above a long pick-one list; it matches label, description and keywords">
          <Menu
            searchable
            searchPlaceholder="Search Languages"
            trigger={<Button variant="tertiary" size="sm">English ▾</Button>}
            items={[
              { group: 'Suggested', label: 'English', description: undefined, keywords: 'English en', selected: true },
              { group: 'Suggested', label: 'हिन्दी', description: 'Hindi', keywords: 'Hindi hi', selected: false },
              { group: 'All Languages', label: 'العربية', description: 'Arabic', keywords: 'Arabic ar', selected: false },
              { group: 'All Languages', label: '中文', description: 'Chinese', keywords: 'Chinese zh', selected: false },
              { group: 'All Languages', label: 'Nederlands', description: 'Dutch', keywords: 'Dutch nl', selected: false },
              { group: 'All Languages', label: 'Français', description: 'French', keywords: 'French fr', selected: false },
              { group: 'All Languages', label: 'Deutsch', description: 'German', keywords: 'German de', selected: false },
              { group: 'All Languages', label: 'Italiano', description: 'Italian', keywords: 'Italian it', selected: false },
              { group: 'All Languages', label: '日本語', description: 'Japanese', keywords: 'Japanese ja', selected: false },
              { group: 'All Languages', label: '한국어', description: 'Korean', keywords: 'Korean ko', selected: false },
              { group: 'All Languages', label: 'Português', description: 'Portuguese', keywords: 'Portuguese pt', selected: false },
              { group: 'All Languages', label: 'Русский', description: 'Russian', keywords: 'Russian ru', selected: false },
              { group: 'All Languages', label: 'Español', description: 'Spanish', keywords: 'Spanish es', selected: false },
              { group: 'All Languages', label: 'Türkçe', description: 'Turkish', keywords: 'Turkish tr', selected: false },
            ]}
          />
        </Example>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'items', type: 'MenuActionItem[]', description: '{ label, icon?, onClick?, danger?, disabled?, divider?, selected?, description?, group? }.' },
            {
              name: 'items[].group',
              type: 'string',
              default: '—',
              description:
                'Heading for the group the item belongs to. Consecutive items with the same group share one MenuGroupHeading and sit a step in from it. Keep the groups together in the array.',
            },
            {
              name: 'items[].selected',
              type: 'boolean',
              default: '—',
              description:
                'Marks the item currently in force, for a menu of mutually exclusive choices rather than actions — the sections a Tabs strip could not fit, for example. Setting it on any item turns the list into a radio group, so the state is announced and not only tinted.',
            },
            { name: 'trigger', type: 'ReactElement', description: 'Custom trigger; defaults to a ⋮ icon button.' },
            { name: 'ariaLabel', type: 'string', default: "'Actions'", description: 'Accessible name for the default trigger.' },
            { name: 'header', type: 'ReactNode', description: 'Read-only content above the items, over a divider: whose menu it is, such as the account name and email.' },
            { name: 'width', type: 'number', description: 'Fixed width in px. By default the list fits its longest item.' },
            { name: 'offset', type: '1 | 2 | 3 | 4 | 5 | 6', description: 'Spacing steps between the trigger and the list, when the list would cover nearby chrome.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Use for secondary/row actions (Edit, Duplicate, Delete).',
            'Put destructive actions last, marked danger, after a divider.',
            'Keep labels to a verb + object.',
            'Confirm destructive actions with a Dialog.',
          ]}
          donts={[
            'Don’t hide the primary action in a menu.',
            'Don’t overload with 10+ items — group or split.',
            'Don’t use for navigation (that’s the sidebar/tabs).',
            'Don’t delete immediately — confirm first.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { Menu } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
