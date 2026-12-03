'use client';

import * as React from 'react';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { Avatar, Button, PeekPanel } from '@ds/components';
import {
  getApplicationDetail,
  getExternalIdentity,
  getGovernanceTeamDetail,
  getUserIdentity,
  listBusinessRoleRows,
  listEntitlementRows,
  listTechnicalRoleRows,
} from '@/data/directory';
import { getOwners } from '@/data/entity-owners';
import { getSodPolicy } from '@/data/sod-policies';
import { EntityAvatar } from './EntityAvatar';
import { IdentityDetailsBody } from './IdentityDetailsBody';
import { RoleDetailsBody } from './RoleDetailsBody';
import { EntitlementPeekPanel } from './ApplicationInventoryTabs';
import type { Item, Kind } from './DisableIdentityModal';

const PAGE: Record<Kind, { href: (id: string) => string; label: string }> = {
  reports: { href: (id) => `/iga/directory/user-identities/${id}`, label: 'Open Identity Page' },
  sponsor: { href: (id) => `/iga/directory/external-identities/${id}`, label: 'Open Identity Page' },
  application: { href: (id) => `/iga/directory/applications/${id}`, label: 'Open Application Page' },
  entitlement: { href: (id) => `/iga/directory/entitlements/${id}`, label: 'Open Entitlement Page' },
  'technical-role': { href: (id) => `/iga/directory/technical-roles/${id}`, label: 'Open Technical Role Page' },
  'business-role': { href: (id) => `/iga/directory/business-roles/${id}`, label: 'Open Business Role Page' },
  'governance-team': { href: (id) => `/iga/directory/governance-teams/${id}`, label: 'Open Team Page' },
  'sod-policy': { href: (id) => `/iga/sod-policies/${id}`, label: 'Open Policy Page' },
};

/**
 * The item beside the Ownership table, the way the Owners tab peeks an owner: the same details
 * body each entity already shows elsewhere (an identity, an entitlement, a role), and for the
 * rest its description and who else owns it. The full page is one click away in the footer.
 */
export function OwnershipPeek({ kind, item, onClose }: { kind: Kind; item: Item; onClose: () => void }) {
  const page = PAGE[kind];
  const footer = (
    <Button
      variant="secondary"
      fullWidth
      endIcon={<OpenInNewOutlined sx={{ fontSize: 16 }} />}
      onClick={() => window.open(page.href(item.id), '_blank', 'noopener,noreferrer')}
    >
      {page.label}
    </Button>
  );

  if (kind === 'entitlement') {
    const ent = listEntitlementRows().find((e) => e.id === item.id);
    if (ent) return <EntitlementPeekPanel entitlement={ent} onClose={onClose} />;
  }
  if (kind === 'reports' || kind === 'sponsor') {
    const person = kind === 'reports' ? getUserIdentity(item.id) : getExternalIdentity(item.id);
    return (
      <PeekPanel avatar={<Avatar name={item.name} size="sm" kind="person" />} title={item.name} onClose={onClose} footer={footer}>
        {person ? <IdentityDetailsBody identity={person} surface="bare" /> : null}
      </PeekPanel>
    );
  }
  if (kind === 'technical-role' || kind === 'business-role') {
    const role = (kind === 'technical-role' ? listTechnicalRoleRows() : listBusinessRoleRows()).find((r) => r.id === item.id);
    return (
      <PeekPanel avatar={<EntityAvatar kind={kind} name={item.name} size="panel" />} title={item.name} onClose={onClose} footer={footer}>
        {role ? <RoleDetailsBody role={role} kind={kind === 'technical-role' ? 'technical' : 'business'} /> : null}
      </PeekPanel>
    );
  }

  // Applications, team seats and SoD policies: what it is, and who answers for it with this person.
  const description =
    kind === 'application'
      ? getApplicationDetail(item.id)?.app.description
      : kind === 'governance-team'
        ? getGovernanceTeamDetail(item.id)?.team.description
        : getSodPolicy(item.id)?.description;
  // The owner store, as Ownership reads it, so a seat just reassigned shows its new reviewer.
  const ownerIds = getOwners(kind, item.id, item.seedOwnerIds ?? []);
  const owners = ownerIds.flatMap((id) => {
    const p = getUserIdentity(id);
    return p ? [p] : [];
  });
  const avatar =
    kind === 'application' ? (
      <EntityAvatar kind="application" name={item.name} size="panel" />
    ) : (
      <EntityAvatar kind={kind === 'governance-team' ? 'governance-team' : 'entitlement'} name={item.name} size="panel" />
    );
  return (
    <PeekPanel avatar={avatar} title={item.name} onClose={onClose} footer={footer}>
      {description && <p className="pt-3 text-body-sm text-text-secondary">{description}</p>}
      <section className="pt-4" aria-label={kind === 'governance-team' ? 'Reviewers' : 'Owners'}>
        <h4 className="mb-2 text-body-sm-strong text-text-primary">
          {kind === 'governance-team' ? 'Reviewers' : 'Owners'} ({owners.length})
        </h4>
        <ul className="flex flex-col gap-2.5">
          {owners.map((p) => (
            <li key={p.id} className="flex min-w-0 items-center gap-2.5">
              <Avatar name={p.name} size="s" kind="person" />
              <span className="min-w-0">
                <span className="block truncate text-body-sm-medium text-text-primary">{p.name}</span>
                <span className="block truncate text-caption text-text-secondary">{p.email}</span>
              </span>
            </li>
          ))}
        </ul>
      </section>
    </PeekPanel>
  );
}

export default OwnershipPeek;
