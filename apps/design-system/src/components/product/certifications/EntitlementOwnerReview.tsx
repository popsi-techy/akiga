'use client';

import * as React from 'react';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import { Avatar, Button, DataTable, IconTile, IdentityCell, InfoBanner, Meter, StatusChip, useToast, type Column } from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { getCertification, type Certification } from '@/data/certifications';
import { getUserIdentity, listUserIdentities } from '@/data/directory';
import {
  daysSince,
  decideItems,
  reviewState,
  reviewerEntitlements,
  signedInReviewer,
  submitReview,
  type OwnedEntitlement,
  type OwnerDecision,
  type OwnerReviewItem,
} from '@/data/entitlement-owner-review';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';
import { ACCESS_DECISIONS, DECISION_LABEL, SodAnalysis } from './ReviewParts';
import { AccessContext, ReviewItemsDrawer, ReviewLoading, ReviewNotFound, ReviewPage } from './ReviewShell';

/** Not used for this long, the access is probably not needed: the reviewer should see it. */
const STALE_DAYS = 60;

type Entitlement = OwnedEntitlement & { selfExcluded: number };

/**
 * The reviewer's side of an Entitlement Owner Review, in the shared review frame (`ReviewShell`).
 *
 * The page lists the reviewer's entitlements with how far each is reviewed. Review Items opens the
 * items drawer for one entitlement: its accounts on the left, the selected account's decision on
 * the right (Approve, Reject or Reassign, always with a justification).
 *
 * What the product does not show, and an owner needs to decide well: the person's job and
 * department, when the access was last used (unused for 60 days is flagged), and whether the
 * person has an open SoD violation. A reviewer never decides their own access.
 */
export function EntitlementOwnerReview({ campaignId }: { campaignId: string }) {
  const toast = useToast();
  const [campaign, setCampaign] = React.useState<Certification | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [entitlements, setEntitlements] = React.useState<Entitlement[]>([]);
  const [reviewer, setReviewer] = React.useState<{ id: string; name: string } | null>(null);
  const [state, setState] = React.useState<ReturnType<typeof reviewState>>({ decisions: {} });
  const [query, setQuery] = React.useState('');
  const [openId, setOpenId] = React.useState<string | null>(null);

  // Store-backed: read after mount.
  React.useEffect(() => {
    const c = getCertification(campaignId);
    setCampaign(c);
    if (c) {
      const me = signedInReviewer(c);
      setReviewer(me ? { id: me.reviewerId, name: me.reviewerName } : null);
      setEntitlements(me ? reviewerEntitlements(c, me.reviewerId) : []);
      setState(reviewState(c.id));
    }
    setLoaded(true);
  }, [campaignId]);

  useSetBreadcrumbs([
    { label: 'Access Certification', href: '/iga/reviewer/access-certification' },
    { label: campaign?.name ?? 'Review' },
  ]);

  if (loaded && !campaign) return <ReviewNotFound />;
  if (!campaign) return <ReviewLoading />;

  const locked = Boolean(state.submittedAt);
  const allItems = entitlements.flatMap((e) => e.items);
  const decidedCount = allItems.filter((i) => state.decisions[i.id]).length;
  const count = (d: OwnerDecision) => allItems.filter((i) => state.decisions[i.id]?.decision === d).length;
  const fallbackName = campaign.fallbackReviewerId ? getUserIdentity(campaign.fallbackReviewerId)?.name : undefined;

  const q = query.trim().toLowerCase();
  const rows = entitlements
    .filter((e) => !q || `${e.entitlement.name} ${e.entitlement.applicationName}`.toLowerCase().includes(q))
    .map((e) => ({ ...e, id: e.entitlement.id }));
  const open = entitlements.find((e) => e.entitlement.id === openId) ?? null;
  const people = listUserIdentities()
    .filter((u) => u.kind === 'internal' && u.id !== reviewer?.id)
    .map((u) => ({ id: u.id, name: u.name }));

  const columns: Column<(typeof rows)[number]>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      width: 260,
      sortable: true,
      value: (r) => r.entitlement.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <IconTile icon={<ShieldOutlined />} size="sm" />
          <span className="truncate">{r.entitlement.name}</span>
        </span>
      ),
    },
    {
      id: 'value',
      header: 'Value',
      width: 170,
      value: (r) => r.entitlement.name,
      render: (r) => <span className="block truncate font-mono text-caption text-text-secondary">{r.entitlement.name.replace(/\s+/g, '_').toLowerCase()}</span>,
    },
    { id: 'risk', header: 'Risk Score', width: 140, sortable: true, value: (r) => r.entitlement.risk, render: (r) => <RiskScoreChip score={r.entitlement.risk} /> },
    {
      id: 'application',
      header: 'Application',
      width: 180,
      sortable: true,
      value: (r) => r.entitlement.applicationName,
      render: (r) => <ApplicationCell id={r.entitlement.applicationId} name={r.entitlement.applicationName} />,
    },
    {
      id: 'progress',
      header: 'Progress',
      width: 200,
      value: (r) => r.items.filter((i) => state.decisions[i.id]).length / r.items.length,
      render: (r) => {
        const done = r.items.filter((i) => state.decisions[i.id]).length;
        return <Meter size="sm" tone={done === r.items.length ? 'success' : 'brand'} value={done} max={r.items.length} label={`${done} of ${r.items.length} accounts reviewed`} />;
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 164,
      align: 'right',
      render: (r) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            setOpenId(r.entitlement.id);
          }}
        >
          {locked ? 'View Items' : 'Review Items'}
        </Button>
      ),
    },
  ];

  const label = (i: OwnerReviewItem) => i.identityName ?? i.accountName;

  const drawer = open && (
    <ReviewItemsDrawer<OwnerReviewItem>
      key={open.entitlement.id}
      items={open.items}
      idOf={(i) => i.id}
      labelOf={label}
      leadingOf={(i) => <Avatar name={label(i)} size="xs" kind={i.identityName ? 'person' : 'entity'} />}
      searchTextOf={(i) => [i.identityName, i.accountName, i.email].filter(Boolean).join(' ')}
      decisions={state.decisions}
      locked={locked}
      bulk={campaign.outcome.bulkAction}
      title={open.entitlement.name}
      subtitle="Entitlement Review"
      icon={<ShieldOutlined />}
      listTitle="Accounts"
      listChip={<StatusChip dot={false} intent="neutral" label={open.entitlement.applicationName} />}
      searchPlaceholder="Search accounts e.g. Emily Davis"
      options={ACCESS_DECISIONS}
      people={people}
      notice={
        open.selfExcluded > 0 ? (
          <InfoBanner
            description={`Your own access to ${open.entitlement.name} is left out. ${fallbackName ?? 'Another reviewer'} decides it, so no one certifies their own access.`}
          />
        ) : undefined
      }
      renderSubject={(i) =>
        i.identityName ? (
          <IdentityCell name={i.identityName} email={i.email || undefined} />
        ) : (
          <IdentityCell name={i.accountName} kind="entity" trailing={<StatusChip dot={false} intent="warning" label="Not Linked" />} />
        )
      }
      renderContext={(i) => (
        <>
          <AccessContext
            rows={[
              { label: 'Job Title', value: i.jobTitle || '—' },
              { label: 'Department', value: i.department || '—' },
              { label: 'Account', value: i.accountName },
              {
                label: 'Last Used',
                value:
                  daysSince(i.lastUsedAt) >= STALE_DAYS ? (
                    <StatusChip dot={false} intent="warning" label={`${daysSince(i.lastUsedAt)} Days Ago`} />
                  ) : (
                    `${daysSince(i.lastUsedAt)} days ago`
                  ),
              },
            ]}
          />
          <SodAnalysis identityName={i.identityName} />
        </>
      )}
      onClose={() => setOpenId(null)}
      onDecide={(ids, decision, comment, to) => {
        setState({ ...decideItems(campaign.id, ids, decision, comment, to) });
        toast.success(
          ids.length === 1 ? `Access ${DECISION_LABEL[decision].toLowerCase()}.` : `${ids.length} access items ${DECISION_LABEL[decision].toLowerCase()}.`,
        );
      }}
    />
  );

  return (
    <ReviewPage
      campaign={campaign}
      typeLabel="Entitlement Owner"
      reviewerName={reviewer?.name}
      heading="Access Review"
      decided={decidedCount}
      total={allItems.length}
      locked={locked}
      submittedAt={state.submittedAt}
      intro="Review each entitlement you own: decide for every account that holds it, then lock the certification."
      lockedNote={`${count('reject')} rejected access item${count('reject') === 1 ? ' is' : 's are'} being removed.`}
      lockSummary={`${count('approve')} approved, ${count('reject')} rejected and ${count('reassign')} reassigned. Rejected access is removed, reassigned items go to their new reviewer, and the decisions can no longer be changed.`}
      onLock={() => {
        setState({ ...submitReview(campaign.id) });
        toast.success('Certification locked.');
      }}
      onExtended={(days) => toast.success(`Timeline extended by ${days} days.`)}
      search={{ value: query, onChange: setQuery, placeholder: 'Search entitlements e.g. Super Admin', label: 'Search Entitlements' }}
      drawer={drawer}
    >
      <DataTable
        layout="fixed"
        columns={columns}
        rows={rows}
        fillHeight
        onRowClick={(r) => setOpenId(r.entitlement.id)}
        emptyTitle={entitlements.length ? 'No Matching Entitlements' : 'Nothing to Review'}
        emptyMessage={entitlements.length ? 'Try a different search.' : 'None of the entitlements in this review are yours.'}
      />
    </ReviewPage>
  );
}
