import { redirect } from 'next/navigation';

/** Out-of-band review is part of the Provisioning Policy now (PDR-0017). */
export default function OutOfBandPoliciesPage() {
  redirect('/iga/provisioning-policies');
}
