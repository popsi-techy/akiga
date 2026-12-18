import { redirect } from 'next/navigation';

/** Out-of-Band Detection Policies were merged into Provisioning Policies, with new ids (PDR-0017). */
export default function OutOfBandPolicyPage() {
  redirect('/iga/provisioning-policies');
}
