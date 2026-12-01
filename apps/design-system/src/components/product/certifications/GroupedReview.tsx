'use client';

/**
 * The reviewer's side of an Application Owner, Role Owner or Orphan Account Review, in the shared
 * review frame (`ReviewShell`): a table of what the reviewer is accountable for (their
 * applications, their roles, the applications holding orphan accounts), and the items drawer per
 * row.
 *
 * - Application Owner: each account in the application, with its entitlements under it. Rejecting
 *   an account removes it with every entitlement on it, so those need no decision of their own.
 * - Role Owner: each member of the role. No application: roles span applications.
 * - Orphan Account: each account linked to no user identity, to delete, link to the user identity
 *   it belongs to, or ignore. Linking suggests the identity whose email matches the account.
 */
import * as React from 'react';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import { Avatar, Button, DataTable, IconTile, IdentityCell, Meter, StatusChip, useToast, type Column } from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { getCertification, TYPE_LABEL, type Certification } from '@/data/certifications';
import { listUserIdentities } from '@/data/directory';
import { campaignItems, personaReviewerId, type CampaignItem } from '@/data/campaign-review';
import { decideItems, reviewState, submitReview, type OwnerDecision } from '@/data/entitlement-owner-review';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { ACCESS_DECISIONS, DECISION_LABEL, ORPHAN_DECISIONS, SodAnalysis } from './ReviewParts';
import { AccessContext, ReviewItemsDrawer, ReviewLoading, ReviewNotFound, ReviewPage, type Decisions } from './ReviewShell';

interface Group {
  id: string;
  name: string;
  /** The role's kind, for a role review. */
  kind?: string;
  applicationId?: string;
  items: CampaignItem[];
}

const GROUP_NOUN: Record<string, { one: string; header: string; icon: React.ReactNode; search: string }> = {
  'application-owner': { one: 'Application', header: 'Application', icon: <AppsOutlined />, search: 'Search applications e.g. Salesforce' },
  'role-owner': { one: 'Role', header: 'Role', icon: <AccountTreeOutlined />, search: 'Search roles e.g. Sales Representative' },
  'orphan-account': { one: 'Application', header: 'Application', icon: <LinkOffOutlined />, search: 'Search applications e.g. GitHub' },
};

const INTRO: Record<string, string> = {
  'application-owner': 'Review every account in the applications you own: approve, reject or reassign each one, then lock the certification.',
  'role-owner': 'Review who is a member of the roles you own: approve, reject or reassign each membership, then lock the certification.',
  'orphan-account': 'These accounts are linked to no user identity. Delete each one, link it to the user identity it belongs to, or ignore it, then lock the certification.',
};

/** An entitlement on a rejected account goes with it: it needs no decision of its own. */
const decidableIn = (decisions: Decisions) => (i: CampaignItem) => !(i.parentId && decisions[i.parentId]?.decision === 'reject');

function groupsOf(c: Certification, items: CampaignItem[]): Group[] {
  const map = new Map<string, Group>();
  for (const i of items) {
    const key = c.type === 'role-owner' ? i.accessName : (i.applicationId ?? 'none');
    const g = map.get(key) ?? {
      id: key,
      name: c.type === 'role-owner' ? i.accessName : (i.applicationName ?? 'Unknown Application'),
      kind: c.type === 'role-owner' ? i.accessType : undefined,
      applicationId: i.applicationId,
      items: [],
    };
    g.items.push(i);
    map.set(key, g);
  }
  return [...map.values()].sort((a, b) => a.name.localeCompare(b.name));
}

export function GroupedReview({ campaignId }: { campaignId: string }) {
  const toast = useToast();
  const [campaign, setCampaign] = React.useState<Certification | null>(null);
  const [loaded, setLoaded] = React.useState(false);
  const [state, setState] = React.useState<ReturnType<typeof reviewState>>({ decisions: {} });
  const [query, setQuery] = React.useState('');
  const [openId, setOpenId] = React.useState<string | null>(null);

  // Store-backed: read after mount.
  React.useEffect(() => {
    const c = getCertification(campaignId);
    setCampaign(c);
    if (c) setState(reviewState(c.id));
    setLoaded(true);
  }, [campaignId]);

  useSetBreadcrumbs([
    { label: 'Access Certification', href: '/iga/reviewer/access-certification' },
    { label: campaign?.name ?? 'Review' },
  ]);

  // The reviewer persona's items; their decisions are read from `state` so a save shows at once.
  const persona = React.useMemo(() => (campaign ? personaReviewerId(campaign) : null), [campaign]);
  const items = React.useMemo(() => (campaign && persona ? campaignItems(campaign).filter((i) => i.reviewerId === persona) : []), [campaign, persona]);
  const identities = React.useMemo(() => listUserIdentities(), []);

  if (loaded && !campaign) return <ReviewNotFound />;
  if (!campaign) return <ReviewLoading />;

  const orphan = campaign.type === 'orphan-account';
  const roleReview = campaign.type === 'role-owner';
  const noun = GROUP_NOUN[campaign.type] ?? GROUP_NOUN['application-owner'];
  const locked = Boolean(state.submittedAt);
  const decidable = decidableIn(state.decisions);
  const isSettled = (i: CampaignItem) => Boolean(state.decisions[i.id]) || !decidable(i);
  const count = (d: OwnerDecision) => items.filter((i) => state.decisions[i.id]?.decision === d).length;
  const reviewerName = persona ? identities.find((u) => u.id === persona)?.name : undefined;

  const q = query.trim().toLowerCase();
  const groups = groupsOf(campaign, items);
  const rows = groups.filter((g) => !q || g.name.toLowerCase().includes(q));
  const open = groups.find((g) => g.id === openId) ?? null;
  const topLevel = (g: Group) => g.items.filter((i) => !i.parentId).length;

  const columns: Column<Group>[] = [
    {
      id: 'name',
      header: noun.header,
      width: 300,
      sortable: true,
      value: (g) => g.name,
      render: (g) =>
        g.applicationId && !roleReview ? (
          <ApplicationCell id={g.applicationId} name={g.name} />
        ) : (
          <span className="flex min-w-0 items-center gap-2.5">
            <Avatar name={g.name} size="s" kind="entity" />
            <span className="truncate">{g.name}</span>
          </span>
        ),
    },
    ...(roleReview
      ? [{ id: 'kind', header: 'Type', width: 160, value: (g: Group) => g.kind ?? '', render: (g: Group) => <StatusChip intent="neutral" dot={false} label={g.kind ?? 'Role'} /> }]
      : []),
    {
      id: 'items',
      header: roleReview ? 'Members' : orphan ? 'Orphan Accounts' : 'Accounts',
      width: 150,
      align: 'right',
      sortable: true,
      value: topLevel,
      render: (g) => <span className="tabular-nums">{topLevel(g)}</span>,
    },
    {
      id: 'progress',
      header: 'Progress',
      width: 220,
      value: (g) => g.items.filter(isSettled).length / g.items.length,
      render: (g) => {
        const done = g.items.filter(isSettled).length;
        return <Meter size="sm" tone={done === g.items.length ? 'success' : 'brand'} value={done} max={g.items.length} label={`${done} of ${g.items.length} items reviewed`} />;
      },
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 164,
      align: 'right',
      render: (g) => (
        <Button
          variant="secondary"
          size="sm"
          onClick={(e) => {
            e.stopPropagation();
            setOpenId(g.id);
          }}
        >
          {locked ? 'View Items' : 'Review Items'}
        </Button>
      ),
    },
  ];

  const lockSummary = orphan
    ? `${count('delete')} to delete, ${count('link')} to link and ${count('ignore')} ignored. Accounts are deleted or linked, and the decisions can no longer be changed.`
    : `${count('approve')} approved, ${count('reject')} rejected and ${count('reassign')} reassigned. Rejected access is removed, reassigned items go to their new reviewer, and the decisions can no longer be changed.`;
  const lockedNote = orphan
    ? `${count('delete')} accounts are being deleted and ${count('link')} linked.`
    : `${count('reject')} rejected access item${count('reject') === 1 ? ' is' : 's are'} being removed.`;

  // An orphan account's likely owner: the user identity with the same email.
  const match = (i: CampaignItem) => (orphan && i.subjectEmail ? identities.find((u) => u.email?.toLowerCase() === i.subjectEmail?.toLowerCase()) : undefined);
  const people = (orphan ? identities : identities.filter((u) => u.kind === 'internal' && u.id !== persona)).map((u) => ({ id: u.id, name: u.name }));
  const listTitle = roleReview ? 'Members' : orphan ? 'Orphan Accounts' : 'Accounts';

  const drawer = open && (
    <ReviewItemsDrawer<CampaignItem>
      key={open.id}
      items={open.items}
      idOf={(i) => i.id}
      labelOf={(i) => (i.parentId ? i.accessName : i.subjectName)}
      leadingOf={(i) =>
        i.parentId ? (
          <ShieldOutlined sx={{ fontSize: 16 }} className="shrink-0 text-icon" aria-hidden />
        ) : (
          <Avatar name={i.subjectName} size="xs" kind={orphan || i.unlinked ? 'entity' : 'person'} />
        )
      }
      parentOf={(i) => i.parentId}
      searchTextOf={(i) => [i.subjectName, i.accessName, i.subjectEmail].filter(Boolean).join(' ')}
      decidable={decidable}
      decisions={state.decisions}
      locked={locked}
      bulk={orphan || campaign.outcome.bulkAction}
      title={open.name}
      subtitle={roleReview ? `${open.kind} Review` : orphan ? 'Orphan Account Review' : 'Application Review'}
      icon={noun.icon}
      listTitle={listTitle}
      listCount={topLevel(open)}
      searchPlaceholder={orphan ? 'Search accounts e.g. svc-backup' : 'Search e.g. Emily Davis'}
      options={orphan ? ORPHAN_DECISIONS : ACCESS_DECISIONS}
      people={people}
      suggestedPerson={(i) => match(i)?.id}
      settledNote="The account holding this entitlement was rejected, so the entitlement is removed with it. Change the account's decision to decide this one separately."
      renderSubject={(i) =>
        i.parentId ? (
          <div className="flex min-w-0 items-center gap-3">
            <IconTile icon={<ShieldOutlined />} size="sm" />
            <div className="min-w-0">
              <div className="truncate text-body-strong text-text-primary">{i.accessName}</div>
              <div className="truncate text-body-sm text-text-secondary">Held by {i.subjectName}</div>
            </div>
          </div>
        ) : orphan || i.unlinked ? (
          <IdentityCell name={orphan ? i.accessName : i.subjectName} email={i.subjectEmail} kind="entity" trailing={<StatusChip dot={false} intent="warning" label="Not Linked" />} />
        ) : (
          <IdentityCell name={i.subjectName} email={i.subjectEmail} />
        )
      }
      renderContext={(i) => (
        <>
          <AccessContext
            rows={[
              { label: orphan ? 'Account' : 'Access Item', value: i.accessName },
              { label: 'Type', value: i.accessType },
              ...(i.applicationName ? [{ label: 'Application', value: i.applicationName }] : []),
              { label: orphan ? 'Email' : 'User Identity', value: orphan ? i.subjectEmail || '—' : i.subjectName },
              ...(orphan
                ? [{ label: 'Possible Owner', value: match(i) ? `${match(i)?.name}, matched by email` : 'No user identity has the same email', wide: true }]
                : []),
            ]}
          />
          {!orphan && <SodAnalysis identityName={i.unlinked ? null : i.subjectName} />}
        </>
      )}
      onClose={() => setOpenId(null)}
      onDecide={(ids, decision, comment, to) => {
        setState({ ...decideItems(campaign.id, ids, decision, comment, to) });
        toast.success(ids.length === 1 ? `Item ${DECISION_LABEL[decision].toLowerCase()}.` : `${ids.length} items ${DECISION_LABEL[decision].toLowerCase()}.`);
      }}
    />
  );

  return (
    <ReviewPage
      campaign={campaign}
      typeLabel={TYPE_LABEL[campaign.type]}
      reviewerName={reviewerName}
      heading={orphan ? 'Orphan Account Review' : 'Access Review'}
      decided={items.filter(isSettled).length}
      total={items.length}
      locked={locked}
      submittedAt={state.submittedAt}
      intro={INTRO[campaign.type]}
      lockedNote={lockedNote}
      lockSummary={lockSummary}
      onLock={() => {
        setState({ ...submitReview(campaign.id) });
        toast.success('Certification locked.');
      }}
      onExtended={(days) => toast.success(`Timeline extended by ${days} days.`)}
      search={{ value: query, onChange: setQuery, placeholder: noun.search, label: `Search ${noun.one}s` }}
      drawer={drawer}
    >
      <DataTable
        layout="fixed"
        columns={columns}
        rows={rows}
        fillHeight
        onRowClick={(g) => setOpenId(g.id)}
        emptyTitle={groups.length ? `No Matching ${noun.one}s` : 'Nothing to Review'}
        emptyMessage={groups.length ? 'Try a different search.' : 'Nothing in this review is assigned to you.'}
      />
    </ReviewPage>
  );
}
