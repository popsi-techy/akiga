'use client';

import { AppAccountsList } from '@/components/product/directory/GlobalResourceLists';

/** App Accounts narrowed to the ones no user identity owns — the sidebar's Orphan Accounts. */
export default function OrphanAccountsPage() {
  return <AppAccountsList orphansOnly />;
}
