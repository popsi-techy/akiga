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
];

export default function ChooseRequestTypePage() {
  const router = useRouter();
  const toast = useToast();
  const [creating, setCreating] = React.useState<AccessRequestType | null>(null);

  useSetBreadcrumbs([
    { label: 'Access Requests', href: LIST },
    { label: 'New Request' },
  ]);

  const start = (type: AccessRequestType) => {
    if (creating) return;
    setCreating(type);
    window.setTimeout(() => {
      try {
        const draft = createAccessRequestDraft(type);
        router.push(`${LIST}/${draft.id}?step=for-whom`);
      } catch {
        setCreating(null);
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
            key={t.type}
            title={t.title}
            description={t.description}
            onClick={() => start(t.type)}
          />
        ))}
      </div>
    </div>
  );
}
