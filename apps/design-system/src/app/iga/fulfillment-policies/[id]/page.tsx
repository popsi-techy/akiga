import { redirect } from 'next/navigation';

/** A Fulfillment Policy is a Provisioning Policy now, with the same id (PDR-0017). */
export default function FulfillmentPolicyPage({ params }: { params: { id: string } }) {
  redirect(`/iga/provisioning-policies/${encodeURIComponent(params.id)}`);
}
