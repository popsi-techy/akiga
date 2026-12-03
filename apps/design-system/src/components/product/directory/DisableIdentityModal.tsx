'use client';

import * as React from 'react';
import PersonOffOutlined from '@mui/icons-material/PersonOffOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import WorkOutlineOutlined from '@mui/icons-material/WorkOutlineOutlined';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import GppMaybeOutlined from '@mui/icons-material/GppMaybeOutlined';
import HandshakeOutlined from '@mui/icons-material/HandshakeOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Button, IconTile, InfoBanner, Modal, Select, StatusChip, TextArea } from '@ds/components';
import { listWorkforceIdentities, listSponsoredIdentities, ownershipsOf, type UserIdentityRow } from '@/data/directory';
import { getOwners, setOwners, type OwnedEntityType } from '@/data/entity-owners';
import { assignManager, getManagerOverrides, resolveManagerId } from '@/data/manager-assignment';
import { getSodPolicySeedOwners, listSodPolicies } from '@/data/sod-policies';
import { assignSponsor } from '@/data/external-lifecycle';
import { personOptions } from './personOptions';

/** The kinds of responsibility a user identity can hold, in the order the modal lists them. */
export type Kind = 'reports' | 'sponsor' | OwnedEntityType;

export const KIND: Record<Kind, { /** What the user identity holds, as a list heading. */ list: string; title: string; icon: React.ReactNode; noun: [string, string]; effect: string }> = {
  reports: {
    list: 'Direct Reports',
    title: 'Manager',
    icon: <GroupsOutlined />,
    noun: ['direct report', 'direct reports'],
    effect: 'Manager access reviews and request approvals for them go to the new manager.',
  },
  sponsor: {
    list: 'Sponsored External Identities',
    title: 'External Identity Sponsor',
    icon: <HandshakeOutlined />,
    noun: ['external identity', 'external identities'],
    effect: 'Onboarding approvals and contract renewals for them go to the new sponsor.',
  },
  application: {
    list: 'Owned Applications',
    title: 'Application Owner',
    icon: <AppsOutlined />,
    noun: ['application', 'applications'],
    effect: 'Owner access reviews and access approvals for these applications go to the new owner.',
  },
  entitlement: {
    list: 'Owned Entitlements',
    title: 'Entitlement Owner',
    icon: <ShieldOutlined />,
    noun: ['entitlement', 'entitlements'],
    effect: 'Owner access reviews and access approvals for these entitlements go to the new owner.',
  },
  'technical-role': {
    list: 'Owned Technical Roles',
    title: 'Technical Role Owner',
    icon: <LaptopOutlined />,
    noun: ['technical role', 'technical roles'],
    effect: 'Role reviews and membership approvals for these roles go to the new owner.',
  },
  'business-role': {
    list: 'Owned Business Roles',
    title: 'Business Role Owner',
    icon: <WorkOutlineOutlined />,
    noun: ['business role', 'business roles'],
    effect: 'Role reviews and membership approvals for these roles go to the new owner.',
  },
  'governance-team': {
    list: 'Governance Team Seats',
    title: 'Governance Team Reviewer',
    icon: <FactCheckOutlined />,
    noun: ['governance team', 'governance teams'],
    effect: 'The new reviewer takes this seat on the team and its open reviews.',
  },
  'sod-policy': {
    list: 'Owned SoD Policies',
    title: 'SoD Policy Owner',
    icon: <GppMaybeOutlined />,
    noun: ['SoD policy', 'SoD policies'],
    effect: 'Violations of these policies are reviewed by the new owner.',
  },
};
export const ORDER: Kind[] = ['reports', 'sponsor', 'application', 'entitlement', 'technical-role', 'business-role', 'governance-team', 'sod-policy'];

export interface Item {
  id: string;
  name: string;
  /** For an owned entity: the seed list its owners fall back to. */
  seedOwnerIds?: string[];
  /** Nobody else is accountable for it, so it is left unowned unless it is handed over. */
  orphaned: boolean;
  /** Other individuals and Governance Teams accountable for it (owned entities only). */
  otherOwners?: number;
  /** Entitlements only: the application it belongs to. */
  applicationId?: string;
  applicationName?: string;
}
export interface Group {
  kind: Kind;
  items: Item[];
}

/** Everything this person is responsible for, grouped by kind, kinds with nothing left out. */
export function responsibilitiesOf(identityId: string): Group[] {
  const overrides = getManagerOverrides();
  const people = listWorkforceIdentities();
  const byKind = new Map<Kind, Item[]>();
  const add = (kind: Kind, item: Item) => byKind.set(kind, [...(byKind.get(kind) ?? []), item]);

  // A direct report always loses their manager, so each one needs a new one.
  for (const p of people) if (p.id !== identityId && resolveManagerId(p.id, overrides) === identityId) add('reports', { id: p.id, name: p.name, orphaned: true });
  // An external's sponsor is a single person: there is no co-sponsor to fall back on.
  for (const x of listSponsoredIdentities()) if (x.sponsorId === identityId) add('sponsor', { id: x.id, name: x.name, orphaned: true });
  for (const o of ownershipsOf(identityId))
    add(o.type, {
      id: o.id,
      name: o.name,
      seedOwnerIds: o.seedOwnerIds,
      orphaned: o.otherOwners === 0,
      otherOwners: o.otherOwners,
      applicationId: o.applicationId,
      applicationName: o.applicationName,
    });
  for (const pol of listSodPolicies()) {
    const seed = getSodPolicySeedOwners(pol.id);
    const owners = getOwners('sod-policy', pol.id, seed);
    if (owners.includes(identityId)) add('sod-policy', { id: pol.id, name: pol.name, seedOwnerIds: seed, orphaned: owners.length === 1, otherOwners: owners.length - 1 });
  }
  return ORDER.filter((k) => byKind.has(k)).map((kind) => ({ kind, items: byKind.get(kind)! }));
}

/**
 * Hand some items of one kind to a new person: the new manager, sponsor, owner or reviewer.
 * Owners are replaced in place, keeping their order; a target who already co-owns is not doubled.
 */
export function transferItems(identityId: string, kind: Kind, items: Item[], target: string, note = '') {
  if (!target || items.length === 0) return;
  if (kind === 'reports') {
    assignManager(items.map((i) => i.id), target);
  } else if (kind === 'sponsor') {
    for (const i of items) assignSponsor(i.id, target, false, note || undefined);
  } else {
    for (const i of items) {
      const owners = getOwners(kind, i.id, i.seedOwnerIds ?? []);
      const next = owners.flatMap((o) => (o === identityId ? (owners.includes(target) ? [] : [target]) : [o]));
      setOwners(kind, i.id, next, owners);
    }
  }
}

/** Hand each kind of responsibility to its new person. */
function transfer(identityId: string, groups: Group[], to: Record<string, string>, note: string) {
  for (const g of groups) if (to[g.kind]) transferItems(identityId, g.kind, g.items, to[g.kind], note);
}

/** The items that would be left with nobody if this person left: every report and sponsored external, and sole-owned entities. */
export const soleItemsOf = (groups: Group[]) => groups.reduce((n, g) => n + g.items.filter((i) => i.orphaned).length, 0);

const listNames = (items: Item[], max = 3) =>
  items.length <= max ? items.map((i) => i.name).join(', ') : `${items.slice(0, max).map((i) => i.name).join(', ')} +${items.length - max} more`;

/**
 * Disable a user identity, handing over what they are responsible for first.
 *
 * Disabling stops the person signing in, so anything only they own (an application, a role,
 * a team seat, the people who report to them, the externals they sponsor) would be left with
 * nobody to review or approve it. Each kind of responsibility is one row with its own new
 * owner, and one picker at the top hands everything to the same person, which is the usual
 * case (a successor or the manager). A row is required only when something in it has no
 * other owner; where co-owners or a Governance Team remain, handing over is optional.
 *
 * With nothing to hand over, the caller keeps the short confirmation instead.
 */
export function DisableIdentityModal({
  open,
  identity,
  mode = 'disable',
  removedText = '',
  onClose,
  onDone,
  onReviewOwnership,
}: {
  open: boolean;
  identity: { id: string; name: string };
  /**
   * `disable`: the hand-over before sign-in is blocked; anything with no other owner must go.
   * `reassign`: Reassign Work, the same rows with nothing required and nothing disabled.
   */
  mode?: 'disable' | 'reassign';
  /** "3 app accounts, 1 technical role and 1 business role", or empty. Disable only. */
  removedText?: string;
  onClose: () => void;
  /** Runs after the transfers are written. In disable mode the caller then disables the identity. */
  onDone: (reason: string) => void;
  /** Disable only: open the Ownership tab, where each item is reassigned. */
  onReviewOwnership?: () => void;
}) {
  const reassign = mode === 'reassign';
  const groups = React.useMemo(() => (open ? responsibilitiesOf(identity.id) : []), [open, identity.id]);
  const people = React.useMemo<UserIdentityRow[]>(
    () => (open ? listWorkforceIdentities().filter((p) => p.id !== identity.id && p.status === 'active') : []),
    [open, identity.id],
  );
  const [all, setAll] = React.useState('');
  const [to, setTo] = React.useState<Record<string, string>>({});
  const [reason, setReason] = React.useState('');
  React.useEffect(() => {
    if (open) {
      setAll('');
      setTo({});
      setReason('');
    }
  }, [open]);

  const options = personOptions(people);
  // Reassigning is a choice row by row; only disabling makes a sole owner's items required.
  const required = reassign ? [] : groups.filter((g) => g.items.some((i) => i.orphaned));
  const handed = groups.filter((g) => to[g.kind]).length;
  const missing = required.filter((g) => !to[g.kind]).length;
  const firstName = identity.name.split(' ')[0];

  if (!reassign) {
    return (
      <DisableSummary
        open={open}
        identity={identity}
        groups={groups}
        people={people}
        removedText={removedText}
        onClose={onClose}
        onDisable={onDone}
        onReviewOwnership={onReviewOwnership}
      />
    );
  }

  const pickAll = (id: string) => {
    setAll(id);
    setTo(Object.fromEntries(groups.map((g) => [g.kind, id])));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={reassign ? <SwapHorizOutlined /> : <PersonOffOutlined />}
      title={reassign ? `Reassign Work of ${identity.name}` : `Disable ${identity.name}`}
      subtitle={
        reassign
          ? `Move what ${firstName} owns, reviews or manages to other user identities. ${firstName} keeps signing in.`
          : `Hand over what ${firstName} is responsible for before sign-in is blocked.`
      }
      width={680}
      footer={
        // The reason stays pinned with the action it explains, while the responsibilities scroll.
        <div className="flex w-full flex-col gap-3">
        <TextArea
          label="Reason"
          rows={2}
          placeholder={reassign ? 'Enter the reason e.g. Moved to the Finance team on Dec 1, 2026' : 'Enter the reason e.g. Left the company on Nov 30, 2026'}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
        />
        <div className="flex w-full items-center justify-between gap-3">
          <span
            role="status"
            className="flex items-center gap-1.5 text-caption"
            style={{ color: missing ? 'var(--ds-color-status-info-fg)' : 'var(--ds-color-text-secondary)' }}
          >
            {missing > 0 && <InfoOutlined sx={{ fontSize: 16 }} aria-hidden />}
            {missing ? `${missing} required ${missing === 1 ? 'handover' : 'handovers'} left` : `${handed} of ${groups.length} ${reassign ? 'reassigned' : 'handed over'}`}
          </span>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button
              variant={reassign ? 'primary' : 'danger'}
              disabled={reassign ? handed === 0 : missing > 0}
              onClick={() => {
                transfer(identity.id, groups, to, reason.trim());
                onDone(reason.trim());
              }}
            >
              {reassign ? 'Reassign Work' : 'Disable User'}
            </Button>
          </div>
        </div>
        </div>
      }
    >
      <div className="flex flex-col gap-5">
        {!reassign && (
          <InfoBanner
            tone="info"
            description={`Sign-in will be blocked${removedText ? ` and ${removedText} will be removed` : ''}. The user identity and its history will stay, so it can be enabled again.`}
          />
        )}

        {/* The usual case first: one successor takes over everything. Rows below can still differ. */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-subtle px-4 py-3">
          <div className="min-w-0">
            <p className="text-body-sm-strong text-text-primary">{reassign ? 'Reassign Everything to One User Identity' : 'Hand Everything to One User Identity'}</p>
            <p className="text-caption text-text-secondary">Fills every row below. Change any row afterwards.</p>
          </div>
          <div className="w-full sm:w-[240px]">
            <Select searchable searchPlaceholder="Search by name or email" placeholder="Select user identity" aria-label="Hand everything to" options={options} value={all} onChange={pickAll} />
          </div>
        </div>

        <section aria-label="Responsibilities">
          <h3 className="mb-2.5 text-body-sm-strong text-text-primary">Responsibilities ({groups.length})</h3>
          <ul className="overflow-hidden rounded-lg border border-border">
            {groups.map((g) => {
              const k = KIND[g.kind];
              const orphaned = g.items.filter((i) => i.orphaned).length;
              const isRequired = !reassign && orphaned > 0;
              const count = `${g.items.length} ${k.noun[g.items.length === 1 ? 0 : 1]}`;
              return (
                <li key={g.kind} className="flex flex-col gap-3 border-b border-border px-4 py-3.5 last:border-b-0 sm:flex-row sm:items-start">
                  <IconTile icon={k.icon} size="md" />
                  <div className="min-w-0 flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-body-sm-strong text-text-primary">
                      {k.title}
                      {!reassign && !isRequired && <StatusChip intent="neutral" dot={false} label="Optional" />}
                    </p>
                    <p className="text-caption text-text-secondary">
                      {g.kind === 'reports' || g.kind === 'sponsor'
                        ? count
                        : orphaned > 0
                          ? `${count} · ${orphaned === g.items.length ? (g.items.length === 1 ? 'No other owner' : 'None has another owner') : `${orphaned} with no other owner`}`
                          : `${count} · Every one has another owner`}
                    </p>
                    <p className="mt-1 truncate text-caption text-text-primary" title={g.items.map((i) => i.name).join(', ')}>
                      {listNames(g.items)}
                    </p>
                    <p className="mt-1 text-caption text-text-tertiary">{k.effect}</p>
                  </div>
                  <div className="w-full shrink-0 sm:w-[220px]">
                    <Select
                      searchable
                      searchPlaceholder="Search by name or email"
                      placeholder="Select user identity"
                      aria-label={`New ${k.title.toLowerCase()}`}
                      required={isRequired}
                      options={options}
                      value={to[g.kind] ?? ''}
                      onChange={(id) => setTo((t) => ({ ...t, [g.kind]: id }))}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>

      </div>
    </Modal>
  );
}

/**
 * Disabling someone who still owns things. The popup offers the usual case only: transfer all
 * ownership to one successor. Reviewing item by item is the Ownership tab's job, one link away.
 * The successor is required while anything would be left with nobody; a justification always is.
 */
function DisableSummary({
  open,
  identity,
  groups,
  people,
  removedText,
  onClose,
  onDisable,
  onReviewOwnership,
}: {
  open: boolean;
  identity: { id: string; name: string };
  groups: Group[];
  people: UserIdentityRow[];
  removedText: string;
  onClose: () => void;
  /** Runs after the ownership is transferred, with the justification. */
  onDisable: (justification: string) => void;
  onReviewOwnership?: () => void;
}) {
  const [to, setTo] = React.useState('');
  const [justification, setJustification] = React.useState('');
  React.useEffect(() => {
    if (open) {
      setTo('');
      setJustification('');
    }
  }, [open]);
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const sole = soleItemsOf(groups);
  const blocked = (sole > 0 && !to) || !justification.trim();
  const firstName = identity.name.split(' ')[0];
  // What would be left with nobody, by kind: "3 direct reports, 1 external identity and 28 entitlements".
  const soleParts = groups.flatMap((g) => {
    const n = g.items.filter((i) => i.orphaned).length;
    return n ? [`${n} ${KIND[g.kind].noun[n === 1 ? 0 : 1]}`] : [];
  });
  const soleText = soleParts.length > 1 ? `${soleParts.slice(0, -1).join(', ')} and ${soleParts[soleParts.length - 1]}` : soleParts[0] ?? '';

  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<PersonOffOutlined />}
      title={`Disable ${identity.name}`}
      subtitle={`${identity.name.split(' ')[0]} still owns, reviews or manages ${total} ${total === 1 ? 'item' : 'items'}.`}
      width={560}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant="danger"
            disabled={blocked}
            onClick={() => {
              const note = justification.trim();
              if (to) for (const g of groups) transferItems(identity.id, g.kind, g.items, to, note);
              onDisable(note);
            }}
          >
            Disable User
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4">
        <p className="text-body-sm text-text-secondary">
          {`Sign-in will be blocked${removedText ? ` and ${removedText} will be removed` : ''}. The user identity and its history will stay, so it can be enabled again.`}
        </p>
        <InfoBanner
          tone="info"
          layout="stacked"
          title={sole > 0 ? `${sole} ${sole === 1 ? 'Item Needs' : 'Items Need'} a New Owner` : 'Everything Is Shared With Other Owners'}
          description={
            sole > 0
              ? `Of ${firstName}'s ${total} items, ${sole} ${sole === 1 ? 'has' : 'have'} no one else responsible (${soleText.replace(/ and (?=[^,]*$)/, ', ')})${total > sole ? ` and ${total - sole} ${total - sole === 1 ? 'is' : 'are'} shared with co-owners` : ''}.`
              : `Every item ${firstName} owns has another owner, so a transfer is optional. Review each item on the Ownership tab.`
          }
          {...(onReviewOwnership
            ? { actionPlacement: 'below' as const, actionLabel: 'Review Individually', actionIcon: <ArrowForwardOutlined />, onAction: onReviewOwnership }
            : {})}
        />
        <div>
          <Select
            label="Or Transfer All Ownership To"
            required={sole > 0}
            searchable
            searchPlaceholder="Search by name or email"
            placeholder="Select user identity"
            options={personOptions(people)}
            value={to}
            onChange={setTo}
          />
        </div>
        <TextArea
          label="Justification"
          required
          rows={3}
          placeholder="Enter the reason e.g. Left the company on Nov 30, 2026"
          value={justification}
          onChange={(e) => setJustification(e.target.value)}
        />
      </div>
    </Modal>
  );
}

/** Whether a user identity holds anything that would need handing over. */
export function hasResponsibilities(identityId: string): boolean {
  return responsibilitiesOf(identityId).length > 0;
}

export default DisableIdentityModal;
