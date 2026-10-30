'use client';

import { OrphanAccountsList } from '@/components/product/directory/OrphanAccountsList';

/** Accounts not linked to any identity, and their lifecycle — the sidebar's Orphan Accounts. */
export default function OrphanAccountsPage() {
  return <OrphanAccountsList />;
}
