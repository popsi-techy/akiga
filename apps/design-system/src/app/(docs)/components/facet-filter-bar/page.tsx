'use client';

import * as React from 'react';
import { PageHeader, Section, Example } from '@/components/docs/primitives';
import { FacetFilterBar, QuickFilter, type FilterGroup, type FilterSelection } from '@ds/components';

const FACETS: FilterGroup[] = [
  {
    id: 'user',
    label: 'User',
    searchPlaceholder: 'Search users e.g. Emma Clark',
    options: [
      ['Alice Brown', 'alice.brown@acme.com', 2],
      ['Carlos Diaz', 'carlos.diaz@acme.com', 1],
      ['Emma Clark', 'emma.clark@acme.com', 3],
      ['Grace Hall', 'grace.hall@acme.com', 1],
      ['Henry Adams', 'henry.adams@acme.com', 1],
      ['John Doe', 'john.doe@acme.com', 2],
      ['Noah Patel', 'noah.patel@acme.com', 1],
    ].map(([name, email, count]) => ({
      id: name as string,
      label: name as string,
      description: email as string,
      avatar: 'person' as const,
      count: count as number,
    })),
  },
  {
    id: 'policy',
    label: 'SoD Policy',
    options: ['Data Handling Policy', 'Finance SoD Policy', 'Privileged Access Policy'].map((n, i) => ({
      id: n,
      label: n,
      avatar: 'entity' as const,
      count: i + 2,
    })),
  },
  {
    id: 'reviewer',
    label: 'Reviewer',
    options: [
      { id: 'amelia', label: 'Amelia Ford', description: 'amelia.ford@acme.com', avatar: 'person' as const, count: 5 },
      { id: 'marcus', label: 'Marcus Lee', description: 'marcus.lee@acme.com', avatar: 'person' as const, count: 2 },
    ],
  },
];

export default function FacetFilterBarDocs() {
  const [value, setValue] = React.useState<FilterSelection>({ user: ['Emma Clark', 'John Doe'] });
  const [quick, setQuick] = React.useState<string | null>(null);

  return (
    <>
      <PageHeader
        eyebrow="Components"
        title="Facet Filter Bar"
        description="The filters themselves, out on the toolbar: one Filter Button-style dropdown per facet. Set, it takes a brand outline and the same brand count pill as Filter Button. Picks are staged: Cancel discards them, Apply Filter applies them."
      />

      <Section
        title="Facets with a quick filter"
        description="Click a facet for its options: a person shows as in the table (avatar, name, email), a policy with its square avatar, and every option carries the number of rows it would leave. Seven or more options get a search box. QuickFilter chips for one-click states go after the divider, and Clear All appears once anything is set."
      >
        <Example label="Two users set; SoD Policy and Reviewer empty">
          <FacetFilterBar
            facets={FACETS}
            value={value}
            onChange={setValue}
            extraActive={quick !== null}
            onClearExtra={() => setQuick(null)}
          >
            <QuickFilter
              ariaLabel="Quick filters"
              value={quick}
              onChange={setQuick}
              options={[{ value: 'unassigned', label: 'Unassigned', count: 1 }]}
            />
          </FacetFilterBar>
        </Example>
      </Section>

      <Section
        title="When to use it"
        description="Two to five facets that fit on one line. Like Filter Drawer, picks wait for Apply Filter."
      >
        <ul className="list-disc space-y-1 pl-5 text-body-sm text-text-secondary">
          <li>More categories than fit on one line: use Filter Drawer.</li>
          <li>No search box beside it when the facets already pick what a search would match.</li>
          <li>One-click states such as Unassigned are QuickFilter chips after the divider, not options in a facet.</li>
        </ul>
      </Section>
    </>
  );
}
