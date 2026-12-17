'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { NavCard, useToast } from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { createAccessRequestDraft } from '@/data/access-requests';
import type { AccessRequestType, ItemsLayout } from '@/data/access-request-types';

const LIST = '/iga/enduser/access-requests';

const TYPES: {
  type: AccessRequestType;
  title: string;
  description: string;
  /** DEMO: the same request with another step 2. */
  itemsLayout?: ItemsLayout;
}[] = [
  {
    type: 'entitlement',
    title: 'Entitlement',
    description: 'Specific entitlements in an application where you already have an account.',
  },
  {
    type: 'application',
    title: 'Application',
    description: 'A new account in an application you cannot access yet.',
  },
  {
    type: 'role',
    title: 'Technical Role',
    description: 'A role that bundles the entitlements a project or duty needs.',
  },
  {
    type: 'entitlement',
    title: 'Entitlement V2',
    description: 'Entitlements from any application, with your selection beside the list.',
    itemsLayout: 'split',
  },
];

export default function ChooseRequestTypePage() {
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = React.useState(false);

  useSetBreadcrumbs([
    { label: 'Access Requests', href: LIST },
    { label: 'New Request' },
  ]);

  const start = (type: AccessRequestType, itemsLayout?: ItemsLayout) => {
    if (creating) return;
    setCreating(true);
    window.setTimeout(() => {
      try {
        const draft = createAccessRequestDraft(type, undefined, itemsLayout);
        router.push(`${LIST}/${draft.id}?step=for-whom`);
      } catch {
        setCreating(false);
        toast.error('Could not start a request. Try again.');
      }
    }, 180);
  };

  return (
    <div className="ds-scroll h-full overflow-y-auto">
      <div className="mb-6">
        <h1 className="text-h2 text-text-primary">Request Type</h1>
        <p className="mt-1 text-body text-text-secondary">Each request type covers a different kind of access.</p>
      </div>

      {/* Plain cards: the title names the type, so no icon tile and no tag repeating it. */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {TYPES.map((t) => (
          <NavCard
            key={t.title}
            title={t.title}
            description={t.description}
            tags={t.itemsLayout ? ['Demo'] : undefined}
            onClick={() => start(t.type, t.itemsLayout)}
          />
        ))}
      </div>
    </div>
  );
}
