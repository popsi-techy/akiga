'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { NavCard, useToast } from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { createAccessRequestDraft } from '@/data/access-requests';
import type { AccessRequestType } from '@/data/access-request-types';

const LIST = '/iga/enduser/access-requests';

const TYPES: {
  type: AccessRequestType;
  title: string;
  description: string;
  /** The V2 layout (?v=2): applications on the left of the items step and of its drawer. */
  v2?: boolean;
}[] = [
  {
    type: 'entitlement',
    title: 'Entitlement',
    description: 'New entitlements in your applications, or more time on the ones you have.',
  },
  {
    type: 'entitlement',
    title: 'Entitlement V2',
    description: 'The same request, picked application by application: choose an app, then its entitlements.',
    v2: true,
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
];

export default function ChooseRequestTypePage() {
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = React.useState(false);

  useSetBreadcrumbs([
    { label: 'Access Requests', href: LIST },
    { label: 'New Request' },
  ]);

  const start = (type: AccessRequestType, asV2 = false) => {
    if (creating) return;
    setCreating(true);
    window.setTimeout(() => {
      try {
        const draft = createAccessRequestDraft(type);
        // Keeps V2 (?v=2) on for the new request, read at click time so the page needs no Suspense.
        const v2 = asV2 || new URLSearchParams(window.location.search).get('v') === '2';
        router.push(`${LIST}/${draft.id}?step=for-whom${v2 ? '&v=2' : ''}`);
      } catch {
        setCreating(false);
        toast.error('Could not start a request. Try again.');
      }
    }, 180);
  };

  return (
    <div className="ds-scroll h-full overflow-y-auto">
      <div className="mb-5">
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
            onClick={() => start(t.type, t.v2)}
          />
        ))}
      </div>
    </div>
  );
}
