'use client';

import * as React from 'react';
import Category from '@mui/icons-material/Category';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import Shield from '@mui/icons-material/Shield';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import Badge from '@mui/icons-material/Badge';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import { useParams } from 'next/navigation';
import EditOutlined from '@mui/icons-material/EditOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Avatar, Button, Card, EmptyState, InfoBanner, Input, Modal, PeekSlot, Section, StatusChip, Tooltip, useToast } from '@ds/components';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { listCustomAttributes } from '@/data/custom-attributes';
import { getCustomValues } from '@/data/custom-attribute-values';
import { formatCustomValue } from '@/components/product/directory/CustomAttributeFields';
import { AttributePreviewCard } from '@/components/product/directory/AttributePreviewCard';
import { LinkedIdentityField, useLinkUserIdentity } from '@/components/product/directory/LinkUserIdentity';
import { removeAccountEntitlement } from '@/data/app-accounts-store';
import { getAppAccountDetail, grantingRoles, listAppAccounts, type AppAccountRow, type EntitlementRow } from '@/data/directory';
import { formatDateTime } from '@/lib/datetime';
import {
  DetailShell,
  DetailShellSkeleton,
  DetailNotFound,
  InfoRow,
  EntityAvatar,
  AddAppAccountDrawer,
  infoIcon,
} from '@/components/product/directory';
import { ApplicationCell, accountAvatarKind, accountDraft, accountMeta } from '@/components/product/directory/appResources';
import { AddAccountEntitlementsDrawer } from '@/components/product/directory/AddAccountEntitlementsDrawer';
import { AccountEntitlementTree } from '@/components/product/directory/AccountEntitlementTree';
import { EntitlementPeekPanel } from '@/components/product/directory/ApplicationInventoryTabs';
import { compulsoryRemovals, linkFindings, lostOnRemove, removalWarnings, type CompulsoryRemoval, type RemovalWarningKind } from '@/data/entitlement-links';
import { nestedEntitlementsEnabled } from '@/data/system-settings';

const muted = (text: string) => <span className="text-text-tertiary">{text}</span>;

/** Opens a value's own page in a new tab, so the reader keeps their place on this one. */
function OpenInNew({ href, label }: { href: string; label: string }) {
  return (
    <Tooltip title="Open in new tab">
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Open ${label} in a new tab`}
        className="grid h-6 w-6 shrink-0 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <OpenInNewOutlined sx={{ fontSize: 16 }} />
      </a>
    </Tooltip>
  );
}

export default function AppAccountDetailPage() {
  const id = String(useParams().id);
  // What the account holds: a flat table of its assignments whose Linked Entitlements column opens
  // what each one passes on (owner's call, 2026-12-14: this replaced the flat held-and-inherited table).
  const toast = useToast();
  const [tab, setTab] = React.useState('overview');
  const [editOpen, setEditOpen] = React.useState(false);
  const [grantOpen, setGrantOpen] = React.useState(false);
  const [entSearch, setEntSearch] = React.useState('');
  const [peek, setPeek] = React.useState<EntitlementRow | null>(null);
  const [removing, setRemoving] = React.useState<EntitlementRow | null>(null);
  const [removingMany, setRemovingMany] = React.useState<EntitlementRow[]>([]);
  const [findingsOpen, setFindingsOpen] = React.useState(false);
  // Created and edited accounts live in this browser's storage — read after mount, and again
  // after a save.
  const [version, setVersion] = React.useState(0);
  const [mounted, setMounted] = React.useState(false);
  React.useEffect(() => setMounted(true), []);
  const linking = useLinkUserIdentity(() => setVersion((v) => v + 1));

  const detail = React.useMemo(() => (mounted ? getAppAccountDetail(id) : null), [id, mounted, version]);
  const row = React.useMemo<AppAccountRow | undefined>(
    () => (mounted ? listAppAccounts().find((a) => a.id === id) : undefined),
    [id, mounted, version],
  );

  if (!mounted) return <DetailShellSkeleton />;
  if (!detail || !row) {
    return <DetailNotFound title="App Account Not Found" backHref="/iga/directory/app-accounts" backLabel="Back to App Accounts" />;
  }
  const { account, applicationName, identityName, entitlements } = detail;
  // Nested entitlements (General Settings): on, the account shows everything it holds through links.
  const nested = nestedEntitlementsEnabled();
  // What removing an entitlement also takes away: anything held only through its links.
  // Only what it inherits through that one alone: anything also assigned directly, or also passed on
  // by another assignment, stays.
  const lostWith = (entId: string) =>
    nested
      ? lostOnRemove(
          entitlements.map((e) => e.id),
          entId,
        ).map((e) => e.name)
      : [];
  // How a removal runs into links (and roles) the account keeps: listed in the remove dialogs.
  const linkWarningsFor = (ids: string[]): LinkWarning[] => {
    const rows = nested
      ? removalWarnings(
          ids,
          entitlements.map((e) => e.id),
        ).map((w) => ({ kind: w.kind, name: w.otherName, removed: entitlements.find((e) => e.id === w.removedId)?.name ?? '' }))
      : [];
    const roleRows = ids.flatMap((id) => {
      const name = entitlements.find((e) => e.id === id)?.name ?? id;
      return grantingRoles(account.identityId, id).map((r) => ({
        kind: 'role' as const,
        name: r.name,
        removed: name,
        roleKind: r.kind === 'technical' ? 'Technical Role' : 'Business Role',
      }));
    });
    return [...rows, ...roleRows];
  };
  // A removal in full: what goes with it (prerequisite, paired, circular), then what it breaks or
  // keeps, checked against everything that goes.
  const removalPlan = (ids: string[]): RemovalPlan => {
    const also = nested
      ? compulsoryRemovals(
          ids,
          entitlements.map((e) => e.id),
        )
      : [];
    const all = [...ids, ...also.map((a) => a.id)];
    return { also, all, warnings: linkWarningsFor(all), lost: ids.length === 1 ? lostWith(ids[0]) : [] };
  };
  const removeAll = (ids: string[]) => {
    ids.forEach((id) => removeAccountEntitlement(account.id, id));
    const first = entitlements.find((e) => e.id === ids[0])?.name ?? 'Entitlement';
    toast.success(ids.length === 1 ? `${first} removed.` : `${ids.length} entitlements removed.`);
    setVersion((v) => v + 1);
  };
  // Prerequisites missing, a paired entitlement held alone, circular links: shown above the list.
  const findings = nested ? linkFindings(account.id) : [];
  // The banner counts by kind; the dialog lists each one under its kind.
  const findingGroups = [
    { title: 'Circular Nesting', one: 'circular nesting', many: 'circular nestings', items: findings.filter((f) => f.includes('circular nesting')) },
    { title: 'Missing Prerequisites', one: 'missing prerequisite', many: 'missing prerequisites', items: findings.filter((f) => f.includes(' requires ')) },
    { title: 'Missing Pairs', one: 'missing pair', many: 'missing pairs', items: findings.filter((f) => f.includes(' is paired with ')) },
  ].filter((g) => g.items.length);
  const meta = accountMeta(row);
  const customAttributes = listCustomAttributes();
  const customValues = getCustomValues('account', account.id);
  const draft = accountDraft(row);

  return (
    <DetailShell
      avatar={<EntityAvatar kind="account" name={account.accountName} size="md" person={accountAvatarKind(account) === 'person'} />}
      title={account.accountName}
      chips={<>{account.identityId === null ? <StatusChip intent="warning" label="Orphan" /> : null}</>}
      description={`${applicationName} app account`}
      actions={
        <>
          {/* Who owns the account, linked or not, beside the one other header action. */}
          <LinkedIdentityField account={account} onLink={() => linking.link(account)} onUnlink={() => linking.unlink(account)} />
          <Button variant="secondary" startIcon={<EditOutlined />} onClick={() => setEditOpen(true)}>
            Edit
          </Button>
        </>
      }
      tabs={[
        { value: 'overview', label: 'Overview' },
        // The count lives on the tab, as on every detail page — never a second heading below it.
        {
          value: 'entitlements',
          label: 'Entitlements',
          count: entitlements.length,
        },
      ]}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'overview' && (
        <div className="grid gap-5 lg:grid-cols-2">
          <AttributePreviewCard
            title="Account Details"
            icon={<Badge />}
            drawerTitle="Account Details"
            description="The account itself. The overview shows the first five."
            drawerIcon={<BadgeOutlined sx={{ fontSize: 22 }} />}
            rows={[
              <InfoRow key="username" icon={infoIcon.account} label="Username" value={account.accountName} />,
              <InfoRow key="email" icon={infoIcon.email} label="Email" value={account.email || muted('—')} />,
              <InfoRow key="firstName" icon={infoIcon.person} label="First Name" value={draft.firstName || muted('—')} />,
              <InfoRow key="lastName" icon={infoIcon.person} label="Last Name" value={draft.lastName || muted('—')} />,
              <InfoRow
                key="type"
                icon={infoIcon.type}
                label="Account Type"
                // A classification, so a neutral chip without a dot (ADR-0022).
                value={<StatusChip intent="neutral" dot={false} label={meta.type} />}
              />,
            ]}
          />
          <AttributePreviewCard
            title="Identity and Access"
            icon={<Shield />}
            drawerTitle="Identity and Access"
            description="Which application this account is in, and who it belongs to. The overview shows the first five."
            drawerIcon={<ShieldOutlined sx={{ fontSize: 22 }} />}
            rows={[
              <InfoRow
                key="application"
                icon={infoIcon.application}
                label="Application"
                value={
                  <span className="flex min-w-0 items-center gap-1.5">
                    <ApplicationCell id={account.applicationId} name={applicationName} />
                    <OpenInNew href={`/iga/directory/applications/${account.applicationId}`} label={applicationName} />
                  </span>
                }
              />,
              <InfoRow
                key="identity"
                icon={infoIcon.person}
                label="User Identity"
                value={
                  account.identityId && identityName ? (
                    <span className="flex min-w-0 items-center gap-2">
                      <Avatar name={identityName} size="xs" kind="person" />
                      <span className="min-w-0 truncate">{identityName}</span>
                      <OpenInNew href={`/iga/directory/user-identities/${account.identityId}`} label={identityName} />
                    </span>
                  ) : (
                    <StatusChip intent="warning" label="Orphan" />
                  )
                }
              />,
              <InfoRow key="entitlements" icon={infoIcon.entitlement} label="Entitlements" value={entitlements.length} />,
              <InfoRow key="updated" icon={infoIcon.updated} label="Last Modified" value={formatDateTime(meta.modifiedAt)} />,
            ]}
          />
          {/* The tenant's own attributes for this account. Five on the card; the rest in Show All. */}
          {customAttributes.length ? (
            <AttributePreviewCard
              title="Custom Attributes"
              icon={<Category />}
              drawerTitle="Custom Attributes"
              description="Fields this tenant added for accounts. The overview shows the first five."
              drawerIcon={<CategoryOutlined sx={{ fontSize: 22 }} />}
              className="lg:col-span-2"
              rows={customAttributes.map((a) => (
                <InfoRow key={a.id} icon={infoIcon.type} label={a.displayName} value={formatCustomValue(a, customValues[a.id]) ?? muted('—')} />
              ))}
            />
          ) : null}
        </div>
      )}
      {tab === 'entitlements' &&
        (entitlements.length === 0 ? (
          // Nothing held yet: a centred empty page with the way to add, as on the resource lists.
          <div className="grid h-full place-items-center">
            <EmptyState
              size="md"
              icon={<ShieldOutlined />}
              title="No Entitlements"
              description="This app account holds no entitlements yet."
              action={
                <Button startIcon={<AddOutlined />} onClick={() => setGrantOpen(true)}>
                  Assign Entitlements
                </Button>
              }
            />
          </div>
        ) : (
          <div className="flex h-full min-h-0 flex-col gap-3">
            <div className="flex shrink-0 items-center justify-between gap-3">
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <div className="w-full max-w-sm">
                  <Input
                    placeholder="Search by name e.g. Super Admin"
                    value={entSearch}
                    onChange={(e) => setEntSearch(e.target.value)}
                    startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                  />
                </div>
              </div>
              <Button startIcon={<AddOutlined />} onClick={() => setGrantOpen(true)}>
                Assign Entitlements
              </Button>
            </div>
            {/* A row opens the entitlement beside the table, as on the application's Entitlements tab. */}
            <div className="flex min-h-0 flex-1">
              <div className="ds-scroll min-h-0 min-w-0 flex-1 overflow-y-auto">
                <div className="flex h-full min-h-0 flex-col gap-3">
                  {findings.length > 0 && (
                    <div className="shrink-0">
                      {/* One line: what kind of problems, and how many; each one is a point in the dialog. */}
                      <InfoBanner
                        tone="warning"
                        title={`Linked Entitlement ${findings.length === 1 ? 'Check' : 'Checks'} Not Met (${findings.length})`}
                        description={findingGroups.map((g) => `${g.items.length} ${g.items.length === 1 ? g.one : g.many}`).join(', ')}
                        action={
                          <Button size="sm" variant="secondary" onClick={() => setFindingsOpen(true)}>
                            View Checks
                          </Button>
                        }
                      />
                    </div>
                  )}
                  <AccountEntitlementTree
                    key={version}
                    entitlements={entitlements}
                    identityId={account.identityId}
                    query={entSearch}
                    onOpen={(e) => setPeek(peek?.id === e.id ? null : e)}
                    onRemove={setRemoving}
                    onRemoveMany={(es) => (es.length === 1 ? setRemoving(es[0]) : setRemovingMany(es))}
                  />
                </div>
              </div>
              <PeekSlot open={peek !== null}>{peek && <EntitlementPeekPanel entitlement={peek} onClose={() => setPeek(null)} />}</PeekSlot>
            </div>
          </div>
        ))}
      <RemoveEntitlementsModal
        open={removing !== null}
        removed={removing ? [removing] : []}
        accountName={account.accountName}
        applicationName={applicationName}
        plan={removing ? removalPlan([removing.id]) : null}
        onClose={() => setRemoving(null)}
        onConfirm={(ids) => {
          removeAll(ids);
          setRemoving(null);
        }}
      />
      <Modal
        open={findingsOpen}
        onClose={() => setFindingsOpen(false)}
        title={`Linked Entitlement Checks Not Met (${findings.length})`}
        subtitle={account.accountName}
        leading={<EntityAvatar kind="account" name={account.accountName} size="panel" person={accountAvatarKind(account) === 'person'} />}
        width={560}
        footer={
          <Button variant="secondary" onClick={() => setFindingsOpen(false)}>
            Close
          </Button>
        }
      >
        {findingGroups.map((g) => (
          <section key={g.title}>
            <h3 className="text-body-sm-strong text-text-primary">{`${g.title} (${g.items.length})`}</h3>
            <ul className="mt-2 flex list-disc flex-col gap-1.5 pl-5 text-body-sm text-text-primary marker:text-text-tertiary">
              {g.items.map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </section>
        ))}
      </Modal>
      <RemoveEntitlementsModal
        open={removingMany.length > 0}
        removed={removingMany}
        accountName={account.accountName}
        applicationName={applicationName}
        plan={removingMany.length ? removalPlan(removingMany.map((e) => e.id)) : null}
        accountAvatar={<EntityAvatar kind="account" name={account.accountName} size="panel" person={accountAvatarKind(account) === 'person'} />}
        onClose={() => setRemovingMany([])}
        onConfirm={(ids) => {
          removeAll(ids);
          setRemovingMany([]);
        }}
      />
      <AddAccountEntitlementsDrawer
        open={grantOpen}
        accountId={account.id}
        accountName={account.accountName}
        applicationId={account.applicationId}
        applicationName={applicationName}
        heldIds={account.entitlementIds}
        // DEMO for review: three filter designs side by side, on this one account only.
        filterVariants={account.id === 'aa-marcus-okta'}
        onClose={() => setGrantOpen(false)}
        onAdded={(count) => {
          setGrantOpen(false);
          setVersion((v) => v + 1);
          toast.success(`${count} entitlement${count === 1 ? '' : 's'} assigned.`);
        }}
      />
      <AddAppAccountDrawer
        open={editOpen}
        applicationId={account.applicationId}
        applicationName={applicationName}
        editing={draft}
        onClose={() => setEditOpen(false)}
        onCreated={() => {
          setEditOpen(false);
          setVersion((v) => v + 1);
          toast.success('App account saved.');
        }}
      />
      {linking.element}
    </DetailShell>
  );
}

type LinkWarning = { kind: RemovalWarningKind | 'role'; name: string; removed: string; roleKind?: string };

/**
 * Each link kind gets its own box: first the ones the removal breaks, then the ones that keep the
 * access anyway. The heading says the consequence; each row names the linked entitlement (or role)
 * and how it is linked.
 */
const LINK_GROUPS: { kind: LinkWarning['kind']; title: string; note: (w: LinkWarning) => string }[] = [
  { kind: 'prerequisite', title: 'Breaks a Prerequisite', note: (w) => `Requires ${w.removed}. It is flagged as missing a prerequisite.` },
  { kind: 'paired', title: 'Breaks a Pair', note: (w) => `Paired with ${w.removed}. It is flagged as held without its pair.` },
  { kind: 'circular', title: 'Kept Through Circular Nesting', note: (w) => `In circular nesting with ${w.removed}, so the account keeps ${w.removed}.` },
  { kind: 'inherited', title: 'Kept Through a Parent', note: (w) => `Passes ${w.removed} on, so the account keeps ${w.removed}.` },
  { kind: 'role', title: 'Kept Through a Role', note: (w) => `${w.roleKind}. Grants ${w.removed}, so the account keeps it while it holds the role.` },
];

type RemovalPlan = { also: CompulsoryRemoval[]; all: string[]; warnings: LinkWarning[]; lost: string[] };

const COMPULSORY: Record<CompulsoryRemoval['kind'], { chip: string; note: (because: string) => string }> = {
  prerequisite: { chip: 'Requires It', note: (b) => `Requires ${b}, so it cannot stay without it.` },
  paired: { chip: 'Paired', note: (b) => `Paired with ${b}. The two are assigned and removed together.` },
  circular: { chip: 'Circular', note: (b) => `In circular nesting with ${b}. Holding either gives both.` },
};

/** One linked entitlement (or role), on its own card. */
function LinkCard({ name, chip, note }: { name: string; chip?: string; note: string }) {
  return (
    <Card padding="sm">
      <div className="flex items-start gap-2.5">
        <Avatar name={name} size="s" kind="entity" />
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 truncate text-body-sm-medium text-text-primary">{name}</span>
            {chip ? <StatusChip intent="warning" dot={false} label={chip} /> : null}
          </div>
          <p className="mt-0.5 text-caption text-text-secondary">{note}</p>
        </div>
      </div>
    </Card>
  );
}

function RemoveEntitlementsModal({
  open,
  removed,
  accountName,
  applicationName,
  plan,
  accountAvatar,
  onClose,
  onConfirm,
}: {
  open: boolean;
  removed: EntitlementRow[];
  accountName: string;
  applicationName: string;
  plan: RemovalPlan | null;
  /** Header mark for a bulk removal; a single one shows the entitlement's own avatar. */
  accountAvatar?: React.ReactNode;
  onClose: () => void;
  /** Every id that goes: the picked ones and those bound to them. */
  onConfirm: (ids: string[]) => void;
}) {
  const n = removed.length;
  const also = plan?.also ?? [];
  const total = n + also.length;
  const warnings = plan?.warnings ?? [];
  const lost = plan?.lost ?? [];
  const names = removed.map((e) => e.name);
  // A long selection is not a sentence: past five, the first three and a count.
  const list = n <= 1 ? (names[0] ?? 'this entitlement') : n <= 5 ? `${names.slice(0, -1).join(', ')} and ${names[n - 1]}` : `${names.slice(0, 3).join(', ')} and ${n - 3} more`;
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={n > 1 ? `Remove ${n} Entitlements?` : 'Remove Entitlement?'}
      subtitle={`${accountName} · ${applicationName}`}
      leading={n === 1 ? <Avatar name={names[0]} size="md" kind="entity" /> : accountAvatar}
      width={560}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" onClick={() => plan && onConfirm(plan.all)}>
            {total > 1 ? `Remove ${total} Entitlements` : 'Remove Entitlement'}
          </Button>
        </div>
      }
    >
      <p className="text-body-sm text-text-secondary">
        {`${accountName} loses ${list} in ${applicationName}${also.length ? `, and the ${also.length === 1 ? 'entitlement' : `${also.length} entitlements`} bound to ${n > 1 ? 'them' : 'it'} below` : ''}. You can assign ${total > 1 ? 'them' : 'it'} again from Assign Entitlements.`}
        {lost.length > 0
          ? ` ${
              lost.length <= 5
                ? `It also loses ${lost.join(', ')}, inherited only through ${names[0]}.`
                : `It also loses ${lost.length.toLocaleString('en-US')} entitlements inherited only through ${names[0]}, including ${lost.slice(0, 3).join(', ')}.`
            }`
          : ''}
      </p>
      {also.length > 0 ? (
        <Section title={`Also Removed (${also.length})`} description="Prerequisite, paired and circular entitlements go together, so these are removed as well.">
          <div className="flex flex-col gap-2">
            {also.map((a) => (
              <LinkCard key={a.id} name={a.name} chip={COMPULSORY[a.kind].chip} note={COMPULSORY[a.kind].note(a.becauseName)} />
            ))}
          </div>
        </Section>
      ) : null}
      {LINK_GROUPS.map((g) => {
        const rows = warnings.filter((w) => w.kind === g.kind);
        if (!rows.length) return null;
        return (
          <Section key={g.kind} title={`${g.title} (${rows.length})`}>
            <div className="flex flex-col gap-2">
              {rows.map((w) => (
                <LinkCard key={`${w.name}-${w.removed}`} name={w.name} note={g.note(w)} />
              ))}
            </div>
          </Section>
        );
      })}
    </Modal>
  );
}
