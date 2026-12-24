'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { NavCard } from '@ds/components';
import { adminGroup } from '@/lib/iga-navigation';

/**
 * The page a sidebar group opens: a card for each page in the group, in the sidebar's order, with
 * its icon, what it is for and how many records it holds. The cards come from the navigation
 * registry, so the page and the sidebar never list different things (PDR-0019).
 */
export function NavGroupPage({ groupId, counts }: { groupId: string; /** Records per page id. Read after mount, as the stores live in the browser. */ counts: () => Record<string, number> }) {
  const router = useRouter();
  const [found, setFound] = React.useState<Record<string, number>>({});
  React.useEffect(() => setFound(counts()), [counts]);
  const group = adminGroup(groupId);
  if (!group) return null;
  return (
    // No page heading: the breadcrumb already names this page.
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {group.children.map((page) => {
        const Icon = page.icon;
        return (
          <NavCard
            key={page.id}
            iconStyle="plain"
            icon={<Icon sx={{ fontSize: 18 }} />}
            title={page.label}
            description={page.description}
            count={found[page.id]}
            onClick={() => router.push(page.href)}
          />
        );
      })}
    </div>
  );
}
