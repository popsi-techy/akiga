'use client';

import * as React from 'react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Tabs } from '@ds/components';
import { AppAccountsList } from '@/components/product/directory/GlobalResourceLists';
import { OrphanAccountsList } from '@/components/product/directory/OrphanAccountsList';

type AccountsTab = 'all' | 'orphans';

/**
 * App Accounts, with Orphan Accounts as its second tab: an orphan is an app account nobody
 * owns, so it is a view of this list rather than a place of its own. `?tab=orphans` opens it.
 */
function AppAccountsTabs() {
  const router = useRouter();
  const pathname = usePathname();
  const tab: AccountsTab = useSearchParams().get('tab') === 'orphans' ? 'orphans' : 'all';

  const setTab = (next: string) => router.replace(next === 'orphans' ? `${pathname}?tab=orphans` : pathname, { scroll: false });

  return (
    <div className="flex h-full flex-col">
      <div className="mb-3 shrink-0">
        <h1 className="text-h2 text-text-primary">App Accounts</h1>
        <p className="mt-1 text-body text-text-secondary">
          {tab === 'orphans'
            ? 'Accounts not linked to any identity, and what became of each: linked, accepted or removed.'
            : "A user identity's account within a specific application."}
        </p>
      </div>
      <div className="mb-5 shrink-0">
        <Tabs
          aria-label="App Accounts"
          value={tab}
          onChange={setTab}
          items={[
            { value: 'all', label: 'All Accounts' },
            { value: 'orphans', label: 'Orphan Accounts' },
          ]}
        />
      </div>
      <div className="min-h-0 flex-1">{tab === 'orphans' ? <OrphanAccountsList /> : <AppAccountsList hideTitle />}</div>
    </div>
  );
}

export default function AppAccountsListPage() {
  return (
    <React.Suspense fallback={null}>
      <AppAccountsTabs />
    </React.Suspense>
  );
}
