import { redirect } from 'next/navigation';

/** The overview moved to Identities itself (PDR-0019). Old links still arrive. */
export default function AllIdentitiesPage() {
  redirect('/iga/identities');
}
