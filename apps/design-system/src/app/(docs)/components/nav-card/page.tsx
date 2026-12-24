'use client';

import * as React from 'react';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import PolicyOutlined from '@mui/icons-material/PolicyOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import { PageHeader, Section, PropsTable, DoDont, Code } from '@/components/docs/primitives';
import { NavCard, useToast } from '@ds/components';

export default function NavCardDocs() {
  const toast = useToast();
  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Nav Card"
        description="A launcher card for landing pages that route into a section: a title with a trailing arrow, a short description, an optional count, and tag chips. The whole card is the target."
      />

      <Section
        title="A grid of destinations"
        description="The caller owns the grid; the card owns its own layout and hover. Use it on a module landing page where the job is choosing where to go, not reading data."
      >
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <NavCard
            title="Applications"
            description="Every governed application with its entitlements, owners, and the accounts tied to each system."
            count={143}
            icon={<AppsOutlined sx={{ fontSize: 20 }} />}
            tags={['Administrator', 'Auditor']}
            onClick={() => toast.info('Would navigate to Applications.')}
          />
          <NavCard
            title="Policies"
            description="Birthright, approval, and separation-of-duties policies that shape how access is granted."
            count={92}
            icon={<PolicyOutlined sx={{ fontSize: 20 }} />}
            tags={['Administrator']}
            onClick={() => toast.info('Would navigate to Policies.')}
          />
          <NavCard
            title="Governance teams"
            description="Teams that own applications, review access, and approve requests on behalf of the organization."
            icon={<GroupsOutlined sx={{ fontSize: 20 }} />}
            onClick={() => toast.info('Would navigate to Governance teams.')}
          />
          <NavCard
            title="Orphan accounts register"
            description="Accounts with no owning identity, cataloged here until the register is available in a later release."
            tags={['Coming soon']}
            disabled
          />
        </div>
        <p className="mt-3 text-body-sm text-text-secondary">
          Counts format with a fixed locale, so the server and the client render the same string and hydration does not
          mismatch.
        </p>
      </Section>

      <Section title="Props">
        <PropsTable
          rows={[
            { name: 'title', type: 'string', description: 'The destination name, rendered at h5.' },
            {
              name: 'description',
              type: 'string',
              description: 'About fifteen words — two lines at most. The card clamps longer copy.',
            },
            { name: 'count', type: 'number', description: 'How many records the view holds.' },
            { name: 'countStyle', type: "'chip' | 'stat'", default: "'chip'", description: 'A small chip at the bottom, or a large figure under the title, for a page about how many of each there are.' },
            { name: 'tags', type: 'string[]', description: 'Labels at the bottom — outlined StatusChip when active, plain caption when disabled.' },
            { name: 'tagIntent', type: 'StatusIntent', default: 'neutral', description: 'Chip color for tags (and matches count when shown).' },
            {
              name: 'tagSlot',
              type: 'ReactNode',
              description: 'Custom chip row — replaces count/tags when set (e.g. mixed StatusChip intents).',
            },
            { name: 'icon', type: 'ReactNode', description: 'Leading icon.' },
            { name: 'iconStyle', type: "'tile' | 'plain'", default: "'tile'", description: 'A brand-tint tile, or the bare icon in grey, as in the sidebar.' },
            { name: 'disabled', type: 'boolean', default: 'false', description: 'Placeholder card — no arrow, muted copy, tags without chips.' },
            { name: 'onClick', type: '() => void', description: 'Navigate. The whole card is the target.' },
          ]}
        />
      </Section>

      <Section title="Guidelines">
        <DoDont
          dos={[
            'Keep descriptions to about fifteen words — a signpost that fills one to one-and-a-half lines, not a summary.',
            'Show count when the number helps someone choose which card to open.',
            'Use consistent icon presence across a grid; a mixed grid looks broken.',
            'Wrap in a Link, or route inside onClick — do not put a button inside the card.',
          ]}
          donts={[
            'Don’t use it for actions that do something; a card that navigates should navigate.',
            'Don’t put more than one line of tags; past that it is a filter, not a label.',
            'Don’t use it as a stat tile — if the number is the point, that is StatTile.',
            'Don’t nest interactive elements inside; the card is already one target.',
          ]}
        />
        <p className="mt-3 text-body-sm text-text-tertiary">
          <Code>{`import { NavCard } from '@ds/components';`}</Code>
        </p>
      </Section>
    </>
  );
}
