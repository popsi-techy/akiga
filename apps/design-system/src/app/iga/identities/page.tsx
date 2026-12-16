'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { NavCard } from '@ds/components';
import { listUserIdentities, listAppAccounts } from '@/data/directory';
import { listIamGroups } from '@/data/iam-groups';


export default function IdentitiesLandingPage() {
  const router = useRouter();
  const appAccounts = listAppAccounts();

  const cards = [
    {
      title: 'Internal Identities',
      description: 'Employees and external identities who hold access, with lifecycle state and primary attributes.',
      href: '/iga/directory/user-identities',
      count: listUserIdentities().length,
    },
    {
      title: 'App Accounts',
      description: 'Application accounts tied to identities across every connected system in the catalog.',
      href: '/iga/directory/app-accounts',
      count: appAccounts.length,
    },
    {
      title: 'Orphan Accounts',
      description: 'Application accounts with no active owning identity, flagged for cleanup or reassignment.',
      href: '/iga/directory/app-accounts?tab=orphans',
      count: appAccounts.filter((a) => a.orphan).length,
    },
    {
      title: 'IAM Groups',
      description: 'Groups in your identity provider that grant access to an application, and the accounts each one links.',
      href: '/iga/groups',
      count: listIamGroups().length,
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
