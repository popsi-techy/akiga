import { redirect } from 'next/navigation';

/** My Assets is a group in the sidebar; its first view is Applications. */
export default function MyAssetsPage() {
  redirect('/iga/enduser/my-assets/applications');
}
