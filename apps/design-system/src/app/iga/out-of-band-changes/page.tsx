import { redirect } from 'next/navigation';

/** Out-of-Band Changes is a tab of Provisioning Tasks now (PDR-0017); `?application=` carries over. */
export default function OutOfBandChangesPage({ searchParams }: { searchParams: { application?: string } }) {
  const app = searchParams.application ? `&application=${encodeURIComponent(searchParams.application)}` : '';
  redirect(`/iga/provisioning-tasks?tab=out-of-band${app}`);
}
