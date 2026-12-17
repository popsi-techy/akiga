'use client';

import * as React from 'react';
import { InfoBanner, InfoRow, InfoRowGroup, Button, IconTile, Section, StatusChip } from '@ds/components';
import { infoIcon } from '@/components/product/directory/infoIcons';
import { ApplicationAvatar } from '@/components/product/directory/appResources';
import { RiskDot, RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import { broughtBy, decisionOf, itemOfPath, rejectEffect, settledBy, survivingPaths, technicalRolesIn, unitOf, unitsOfRole, type AccessItem, type AccessUnit, type Decisions, type UserAccess } from '@/data/user-access-items';
import type { OwnerDecision } from '@/data/entitlement-owner-review';
import { formatDate } from '@/lib/datetime';
import { ConnectedRow, RejectNotice, TYPE_ICON, countByType, countOf, listNames, pathLabel, typeLabel } from './accessReviewParts';
import { DecisionChip, DecisionForm, DecisionMark, GrantNotice, RejectEffect, type DecisionDraft } from './ReviewParts';

export interface PaneProps {
  access: UserAccess;
  decisions: Decisions;
  draft: DecisionDraft;
  onDraft: (d: DecisionDraft) => void;
  locked: boolean;
  people: { id: string; name: string; email?: string }[];
  /** The decisions the campaign allows; the default set when not given. */
  options?: OwnerDecision[];
  campaignEnd: string;
  /** Opens another item of this person's access. */
  onOpen: (id: string) => void;
  onOpenRole: (roleId: string) => void;
}

const signIn = (days: number) => (days === 0 ? 'Today' : countOf(days, 'day') + ' ago');

/** The heading every pane opens with: what it is, its type, its risk, and how it was decided. */
function PaneHeading({ mark, name, type, risk, description, children }: { mark: React.ReactNode; name: string; type: string; risk?: number; description?: string; children?: React.ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-3">
      <div className="flex min-w-0 items-center gap-3">
        {mark}
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="text-h5 text-text-primary">{name}</h2>
            <StatusChip dot={false} intent="neutral" label={type} />
            {risk != null && <RiskScoreChip score={risk} />}
          </div>
          {description ? <p className="mt-1 text-body-sm text-text-secondary">{description}</p> : null}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">{children}</div>
    </div>
  );
}

/**
 * One item of a person's access: what it is, what it is connected to, and the decision. The
 * connections are the point: a role lists what it grants and which of it would stay, an account
 * lists what sits on it, an entitlement lists everything that grants it.
 */
export function AccessItemPane({ item, ...p }: PaneProps & { item: AccessItem }) {
  const { access, decisions, draft, onOpen } = p;
  const account = settledBy(access, item, decisions);
  const unit = item.type === 'entitlement' ? unitOf(access, item) : undefined;
  const decision = decisionOf(access, item, decisions);
  const effect = rejectEffect(access, [item.id], decisions);
  // The list of what a role grants shows the outcome as soon as Reject is chosen.
  const rejecting = draft.decision === 'reject' || (!draft.decision && decision === 'reject');
  // Roles rejected in this review no longer count as another way to the access.
  const paths = unit ? unit.paths.filter((x) => x.kind === 'direct' || x.ended || decisions[itemOfPath(access, unit, x)?.id ?? '']?.decision !== 'reject') : [];
  const otherRole = paths.find((x) => x.kind !== 'direct' && !x.ended);

  return (
    <>
      <PaneHeading
        mark={<IconTile icon={TYPE_ICON[item.type]} tone="neutral" size="lg" />}
        name={item.name}
        type={typeLabel(item.type)}
        risk={item.risk}
        description={item.type === 'account' ? undefined : item.description}
      >
        <DecisionChip decision={decision} />
      </PaneHeading>

      {item.type !== 'entitlement' && !item.roleId && (
        <Section title="Basic Details" boxed>
          <div className="px-4">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.application} label="Application" value={item.applicationName} />
              {item.type === 'license' && <InfoRow icon={infoIcon.account} label="Account" value={item.accountName} />}
              {item.type === 'account' && item.description && <InfoRow icon={infoIcon.email} label="Email" value={item.description} />}
              <InfoRow icon={infoIcon.updated} label="Last Sign-In" value={signIn(item.inactiveDays ?? 0)} />
            </InfoRowGroup>
          </div>
        </Section>
      )}

      {unit && (
        <GrantNotice
          paths={unit.paths}
          defaultOpen={unit.paths.length > 1}
          action={(path) => {
            const source = itemOfPath(access, unit, path);
            if (!source || source.id === item.id) return null;
            return (
              <>
                <DecisionMark decision={decisions[source.id]?.decision} />
                <Button variant="secondary" size="sm" onClick={() => onOpen(source.id)} aria-label={`Review ${path.sourceName}`}>
                  Review
                </Button>
              </>
            );
          }}
        />
      )}

      {account ? (
        <InfoBanner
          layout="stacked"
          title="Removed With the Account"
          description={`You rejected the account ${account.name}, and this goes with it. To decide on it separately, change the decision on the account.`}
          action={
            <Button variant="secondary" size="sm" onClick={() => onOpen(account.id)}>
              Review Account
            </Button>
          }
        />
      ) : !item.decidable && unit ? (
        <FollowsRole access={access} unit={unit} />
      ) : (
        <DecisionForm
          draft={draft}
          onChange={p.onDraft}
          people={p.people}
          locked={p.locked}
          options={p.options}
          subject={item.type === 'account' ? 'account' : item.type === 'entitlement' ? 'access' : 'grant'}
          campaignEnd={p.campaignEnd}
          notice={
            draft.decision !== 'reject' ? null : unit ? (
              <RejectEffect
                paths={paths}
                action={
                  otherRole ? (
                    <Button variant="secondary" size="sm" onClick={() => p.onOpenRole(otherRole.sourceId)}>
                      Review {otherRole.sourceName}
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <RejectNotice items={[item]} effect={effect} onOpenRole={p.onOpenRole} />
            )
          }
        />
      )}

      {item.roleId && <IncludedAccess access={access} role={item} decisions={decisions} rejecting={rejecting} onOpen={onOpen} />}
      {item.type === 'account' && <OnThisAccount access={access} accountId={item.accountId!} decisions={decisions} onOpen={onOpen} />}
    </>
  );
}

/** Access only roles grant: nothing to decide here, so it names the roles that decide it. */
function FollowsRole({ access, unit }: { access: UserAccess; unit: AccessUnit }) {
  const roles = unit.paths.filter((x) => !x.ended && itemOfPath(access, unit, x)).map(pathLabel);
  return (
    <InfoBanner
      layout="stacked"
      title={roles.length === 1 ? 'Decided With the Role' : 'Decided With the Roles'}
      description={
        roles.length === 1
          ? `Only ${roles[0]} grants this access, so your decision on the role applies here too.`
          : `${listNames(roles)} grant this access. It is removed only when you reject ${roles.length === 2 ? 'both' : 'all of them'}.`
      }
    />
  );
}

/** Everything a role grants, and for each entitlement whether anything else grants it too. */
function IncludedAccess({ access, role, decisions, rejecting, onOpen }: { access: UserAccess; role: AccessItem; decisions: Decisions; rejecting: boolean; onOpen: (id: string) => void }) {
  const units = unitsOfRole(access, role.roleId!);
  const inside = role.type === 'business-role' ? technicalRolesIn(role.roleId!) : [];
  return (
    <Section
      title={`Included Access (${units.length})`}
      boxed
      description={inside.length ? `Includes the technical ${inside.length === 1 ? 'role' : 'roles'} ${listNames(inside.map((t) => t.name))}.` : 'Your decision applies to everything this role grants.'}
    >
      <ul>
        {units.map((u) => {
          const own = u.paths.find((x) => x.sourceId === role.roleId);
          const others = survivingPaths(access, u, decisions).filter((x) => x.sourceId !== role.roleId);
          const via = role.type === 'business-role' ? broughtBy(role.roleId!, u.entitlementId) : null;
          const target = access.items.find((i) => i.type === 'entitlement' && i.entitlementId === u.entitlementId);
          const also = others.length ? `Also through ${others.length === 1 ? pathLabel(others[0]) : `${others.length} others`}` : 'Only through this role';
          return (
            <ConnectedRow
              key={u.entitlementId}
              icon={infoIcon.entitlement}
              name={
                <>
                  <span className="truncate">{u.name}</span>
                  <RiskDot score={u.risk} />
                </>
              }
              caption={[u.applicationName, via].filter(Boolean).join(' · ')}
              trailing={
                own?.ended ? (
                  `Ended ${formatDate(own.validUntil!)}`
                ) : rejecting ? (
                  <>
                    {others.length ? <span>{also}</span> : null}
                    <StatusChip dot={false} intent={others.length ? 'neutral' : 'danger'} label={others.length ? 'Stays' : 'Will Be Removed'} />
                  </>
                ) : (
                  also
                )
              }
              onOpen={target ? () => onOpen(target.id) : undefined}
            />
          );
        })}
      </ul>
    </Section>
  );
}

/** The entitlements and licenses on an account, each opening its own decision. */
function OnThisAccount({ access, accountId, decisions, onOpen }: { access: UserAccess; accountId: string; decisions: Decisions; onOpen: (id: string) => void }) {
  const items = access.items.filter((i) => i.accountId === accountId && i.type !== 'account');
  if (!items.length) return null;
  return (
    <Section title={`On This Account (${items.length})`} boxed description="Rejecting the account removes what is assigned to it directly.">
      <ul>
        {items.map((i) => (
          <ItemRow key={i.id} access={access} item={i} decisions={decisions} onOpen={onOpen} />
        ))}
      </ul>
    </Section>
  );
}

function ItemRow({ access, item, decisions, onOpen }: { access: UserAccess; item: AccessItem; decisions: Decisions; onOpen: (id: string) => void }) {
  return (
    <ConnectedRow
      icon={TYPE_ICON[item.type]}
      name={
        <>
          <span className="truncate">{item.name}</span>
          {item.risk != null && <RiskDot score={item.risk} />}
        </>
      }
      caption={item.decidable ? typeLabel(item.type) : `${typeLabel(item.type)} · ${throughText(access, item)}`}
      trailing={<DecisionMark decision={decisionOf(access, item, decisions)} />}
      onOpen={() => onOpen(item.id)}
    />
  );
}

/** "Through Cloud Engineer", or the count when several roles grant it. */
export function throughText(access: UserAccess, item: AccessItem): string {
  const roles = (unitOf(access, item)?.paths ?? []).filter((x) => x.kind !== 'direct' && !x.ended);
  return roles.length === 1 ? `Through ${roles[0].sourceName}` : `Through ${roles.length} roles`;
}

/** A whole application: one decision for everything the person has in it, or a way into each item. */
export function ApplicationPane({ applicationId, ...p }: PaneProps & { applicationId: string }) {
  const { access, decisions, draft, onOpen } = p;
  const items = access.items.filter((i) => i.applicationId === applicationId);
  const own = items.filter((i) => i.decidable);
  const fromRoles = items.filter((i) => !i.decidable);
  const name = items[0]?.applicationName ?? '';
  const done = own.filter((i) => decisionOf(access, i, decisions)).length;
  return (
    <>
      <PaneHeading mark={<ApplicationAvatar id={applicationId} name={name} />} name={name} type="Application" description={`${countByType(own)} assigned directly.`}>
        <StatusChip dot={false} intent={done === own.length ? 'success' : 'warning'} label={`${done} of ${own.length} Reviewed`} />
      </PaneHeading>
      <Section title={`Assigned Directly (${own.length})`} boxed description="Decide on all of it together below, or open an item to decide on it alone.">
        <ul>
          {own.map((i) => (
            <ItemRow key={i.id} access={access} item={i} decisions={decisions} onOpen={onOpen} />
          ))}
        </ul>
      </Section>
      {fromRoles.length > 0 && (
        <Section title={`Granted by Roles (${fromRoles.length})`} boxed description="This follows your decision on each role.">
          <ul>
            {fromRoles.map((i) => (
              <ItemRow key={i.id} access={access} item={i} decisions={decisions} onOpen={onOpen} />
            ))}
          </ul>
        </Section>
      )}
      <DecisionForm
        draft={draft}
        onChange={p.onDraft}
        people={p.people}
        locked={p.locked}
        options={p.options}
        subject="grant"
        campaignEnd={p.campaignEnd}
        notice={
          draft.decision === 'reject' ? (
            <RejectNotice
              items={own}
              effect={rejectEffect(access, own.map((i) => i.id), decisions)}
              onOpenRole={p.onOpenRole}
            />
          ) : done > 0 && draft.decision ? (
            <InfoBanner description={`This replaces the ${done === 1 ? 'decision' : 'decisions'} you already made on ${countOf(done, 'item')} in ${name}.`} />
          ) : null
        }
      />
    </>
  );
}
