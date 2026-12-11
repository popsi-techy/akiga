'use client';

import * as React from 'react';
import Category from '@mui/icons-material/Category';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import Shield from '@mui/icons-material/Shield';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import Badge from '@mui/icons-material/Badge';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import { useParams, useSearchParams } from 'next/navigation';
import EditOutlined from '@mui/icons-material/EditOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Avatar, Button, Dialog, EmptyState, EntityTitle, InfoBanner, Input, Modal, PeekSlot, QuickFilter, StatusChip, Tooltip, useToast } from '@ds/components';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import { AccountEntitlementGraph } from '@/components/product/directory/AccountEntitlementGraph';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import { listCustomAttributes } from '@/data/custom-attributes';
import { getCustomValues } from '@/data/custom-attribute-values';
import { formatCustomValue } from '@/components/product/directory/CustomAttributeFields';
import { AttributePreviewCard } from '@/components/product/directory/AttributePreviewCard';
import { LinkedIdentityField, useLinkUserIdentity } from '@/components/product/directory/LinkUserIdentity';
import { removeAccountEntitlement } from '@/data/app-accounts-store';
import { getAppAccountDetail, listAppAccounts, type AppAccountRow, type EntitlementRow } from '@/data/directory';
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
import { accountAccess, linkFindings, lostOnRemove } from '@/data/entitlement-links';
import { AccountAccessTable, accessCounts, type AccessFilter } from '@/components/product/directory/AccountAccessTable';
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
  // Two ways to show what the account holds, side by side as tabs while both are compared:
  // Entitlements is the flat table of everything held, assigned and inherited; Entitlements V2 is a flat table whose Linked Entitlements
  // column opens what each assignment passes on. `?v=2` opens straight on V2.
  const startOn = useSearchParams().get('v');
  const toast = useToast();
  const [tab, setTab] = React.useState(startOn === '2' ? 'entitlements-v2' : 'overview');
  const tree = tab === 'entitlements-v2';
  const [editOpen, setEditOpen] = React.useState(false);
  const [grantOpen, setGrantOpen] = React.useState(false);
  const [graphOpen, setGraphOpen] = React.useState(false);
  const [entSearch, setEntSearch] = React.useState('');
  const [accessOnly, setAccessOnly] = React.useState<AccessFilter | null>(null);
  const [peek, setPeek] = React.useState<EntitlementRow | null>(null);
  const [removing, setRemoving] = React.useState<EntitlementRow | null>(null);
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
  const lostWith = (entId: string) => (nested ? lostOnRemove(entitlements.map((e) => e.id), entId).map((e) => e.name) : []);
  // Prerequisites missing, a paired entitlement held alone, circular links: shown above V2's list.
  const findings = nested ? linkFindings(account.id) : [];
  const meta = accountMeta(row);
  const customAttributes = listCustomAttributes();
  const customValues = getCustomValues('account', account.id);
  const draft = accountDraft(row);
  // Everything the account holds, flat: assigned, and (with nested entitlements on) inherited through links.
  const access = accountAccess(account.id).filter((e) => nested || e.how === 'direct');
  const accessTotals = accessCounts(access);

  return (
    <DetailShell
      avatar={<EntityAvatar kind="account" name={account.accountName} size="md" person={accountAvatarKind(account) === 'person'} />}
      title={account.accountName}
      chips={
        <>
          {account.identityId === null ? <StatusChip intent="warning" label="Orphan" /> : null}
        </>
      }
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
        { value: 'entitlements', label: 'Entitlements', count: access.length },
        { value: 'entitlements-v2', label: 'Entitlements V2', count: entitlements.length },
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
      {(tab === 'entitlements' || tab === 'entitlements-v2') &&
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
                {/* Direct or inherited, beside the search it narrows; only when there is something inherited. */}
                {!tree && accessTotals.inherited > 0 && (
                  <QuickFilter
                    ariaLabel="Filter by access type"
                    options={[
                      { value: 'direct', label: 'Direct', count: accessTotals.direct },
                      { value: 'inherited', label: 'Inherited', count: accessTotals.inherited },
                    ]}
                    value={accessOnly}
                    onChange={setAccessOnly}
                  />
                )}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                {/* The same holdings as a graph that opens step by step from the account. */}
                <Button variant="secondary" startIcon={<AccountTreeOutlined />} onClick={() => setGraphOpen(true)}>
                  Visualize
                </Button>
                <Button startIcon={<AddOutlined />} onClick={() => setGrantOpen(true)}>
                  Assign Entitlements
                </Button>
              </div>
            </div>
            {/* A row opens the entitlement beside the table, as on the application's Entitlements tab. */}
            <div className="flex min-h-0 flex-1">
              <div className="ds-scroll min-h-0 min-w-0 flex-1 overflow-y-auto">
                {tree ? (
                  // Searches inherited entitlements too, so it takes the whole list and the query.
                  <div className="flex h-full min-h-0 flex-col gap-3">
                    {findings.length > 0 && (
                      <div className="shrink-0">
                        <InfoBanner
                          tone="warning"
                          layout="stacked"
                          title={`Linked Entitlement ${findings.length === 1 ? 'Check' : 'Checks'} Not Met (${findings.length})`}
                          description={findings.join(' ')}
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
                    />
                  </div>
                ) : (
                  <div className="flex h-full min-h-0 flex-col gap-3">
                    {findings.length > 0 && (
                      <div className="shrink-0">
                        <InfoBanner
                          tone="warning"
                          layout="stacked"
                          title={`Linked Entitlement ${findings.length === 1 ? 'Check' : 'Checks'} Not Met (${findings.length})`}
                          description={findings.join(' ')}
                        />
                      </div>
                    )}
                    <div className="min-h-0 flex-1">
                      <AccountAccessTable
                        entries={access}
                        identityId={account.identityId}
                        query={entSearch}
                        only={accessOnly}
                        onOpen={(e) => setPeek(peek?.id === e.id ? null : e)}
                        onRemove={setRemoving}
                      />
                    </div>
                  </div>
                )}
              </div>
              <PeekSlot open={peek !== null}>{peek && <EntitlementPeekPanel entitlement={peek} onClose={() => setPeek(null)} />}</PeekSlot>
            </div>
          </div>
        ))}
      <Modal
        open={graphOpen}
        onClose={() => setGraphOpen(false)}
        icon={<AccountTreeOutlined />}
        title={<EntityTitle parts={['Entitlement Graph of', { name: account.accountName }, 'in', { name: applicationName }]} />}
        subtitle="A view-only map of what this app account holds, assigned and inherited."
        width={1200}
        height="85vh"
      >
        {graphOpen && <AccountEntitlementGraph accountName={account.accountName} avatarKind={accountAvatarKind(account)} entitlements={entitlements} />}
      </Modal>
      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Remove Entitlement?"
        confirmLabel="Remove Entitlement"
        tone="danger"
        onConfirm={() => {
          if (!removing) return;
          removeAccountEntitlement(account.id, removing.id);
          toast.success(`${removing.name} removed.`);
          setRemoving(null);
          setVersion((v) => v + 1);
        }}
      >
        {`${account.accountName} loses ${removing?.name ?? 'this entitlement'} in ${applicationName}. You can assign it again from Assign Entitlements.`}
        {removing && lostWith(removing.id).length > 0 && (
          <span className="mt-2 block">
            {(() => {
              // A thousand names is not a sentence: past five, the count and the riskiest few.
              const lost = lostWith(removing.id);
              return lost.length <= 5
                ? `It also loses ${lost.join(', ')}, which it inherits only through ${removing.name}.`
                : `It also loses ${lost.length.toLocaleString('en-US')} entitlements it inherits only through ${removing.name}, including ${lost.slice(0, 3).join(', ')}.`;
            })()}
          </span>
        )}
      </Dialog>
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
