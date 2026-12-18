import { redirect } from 'next/navigation';

/** Fulfillment and Out-of-Band Detection Policies are one Provisioning Policy now (PDR-0017). */
export default function FulfillmentPoliciesPage() {
  redirect('/iga/provisioning-policies');
}
