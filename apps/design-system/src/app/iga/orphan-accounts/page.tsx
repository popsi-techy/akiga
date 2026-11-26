import { redirect } from 'next/navigation';

/** Orphan Accounts is now a tab of App Accounts; old links land on it. */
export default function OrphanAccountsPage() {
  redirect('/iga/directory/app-accounts?tab=orphans');
}
