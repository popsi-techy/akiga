'use client';

import * as React from 'react';
import { IdentityTip } from '@/components/product/directory/IdentityTip';
import { listUserIdentities } from '@/data/directory';
import type { SeedUserIdentity } from '@/data/seed';
import type { GovernanceIdentity } from '@/data/request-governance';

/**
 * The info icon beside a person on a request, opening the directory's identity hover card:
 * their directory record when one has the same email, otherwise what the request itself
 * knows (name, email, job title).
 */
export function PersonTip({ person, insideControl }: { person: GovernanceIdentity; insideControl?: boolean }) {
  const known = React.useMemo(
    () => listUserIdentities().find((u) => u.email.toLowerCase() === person.email.toLowerCase()),
    [person.email],
  );
  const identity: SeedUserIdentity = known ?? {
    id: person.id,
    name: person.name,
    email: person.email,
    jobTitle: person.title ?? '',
    department: '',
    status: 'active',
    kind: 'internal',
  };
  // Only a directory record has an identity page to open.
  return <IdentityTip identity={identity} openable={Boolean(known)} insideControl={insideControl} />;
}
