'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { NavCard } from '@ds/components';
import { fulfillmentPolicies } from '@/data/fulfillment-policies';
import { sodPolicies } from '@/data/sod-seed';

/** Birthright has no data source yet — placeholder demo count. */
const BIRTHRIGHT_COUNT_PLACEHOLDER = 12;
const APPROVAL_POLICIES_COUNT_PLACEHOLDER = 8;

export default function PoliciesLandingPage() {
  const router = useRouter();
  // Read after mount: the store is in the browser.
  const [provisioningCount, setProvisioningCount] = React.useState(0);
  React.useEffect(() => setProvisioningCount(fulfillmentPolicies.list().length), []);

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
      title: 'Provisioning Policies',
      description: 'Who completes manual provisioning tasks, and which changes made outside IGA are reviewed and by whom.',
      href: '/iga/provisioning-policies',
      count: provisioningCount,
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
