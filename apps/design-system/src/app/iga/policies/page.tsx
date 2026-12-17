'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { NavCard } from '@ds/components';
import { fulfillmentPolicies } from '@/data/fulfillment-policies';
import { oobPolicies } from '@/data/out-of-band-policies';
import { sodPolicies } from '@/data/sod-seed';

/** Birthright has no data source yet — placeholder demo count. */
const BIRTHRIGHT_COUNT_PLACEHOLDER = 12;
const APPROVAL_POLICIES_COUNT_PLACEHOLDER = 8;

export default function PoliciesLandingPage() {
  const router = useRouter();
  // Read after mount: the store is in the browser.
  const [fulfillmentCount, setFulfillmentCount] = React.useState(0);
  const [oobCount, setOobCount] = React.useState(0);
  React.useEffect(() => {
    setFulfillmentCount(fulfillmentPolicies.list().length);
    setOobCount(oobPolicies.list().length);
  }, []);

  const cards = [
    {
      title: 'SoD Policies',
      description: 'Separation-of-duties rules that flag when the same person holds conflicting entitlements.',
      href: '/iga/sod-policies',
      count: sodPolicies.length,
    },
    {
      title: 'Approval Policies',
      description: 'Access requests routed through the right approvers, escalation paths, and service-level targets.',
      href: '/iga/automation/approval-policies',
      count: APPROVAL_POLICIES_COUNT_PLACEHOLDER,
    },
    {
      title: 'Birthright Policies',
      description: 'Baseline entitlements granted automatically from who someone is—their job, location, or attributes.',
      href: '/iga/birthright',
      count: BIRTHRIGHT_COUNT_PLACEHOLDER,
    },
    {
      title: 'Fulfillment Policies',
      description: 'Set who completes manual provisioning tasks for each application.',
      href: '/iga/fulfillment-policies',
      count: fulfillmentCount,
    },
    {
      title: 'Out-of-Band Detection Policies',
      description: 'Set which changes made outside IGA need review, for one or more applications.',
      href: '/iga/out-of-band-policies',
      count: oobCount,
    },
  ];

  return (
    <div>
      {/* No page heading — the breadcrumb already names this view. */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {cards.map((c) => (
          <NavCard key={c.title} title={c.title} description={c.description} count={c.count} onClick={() => router.push(c.href)} />
        ))}
      </div>
    </div>
  );
}
