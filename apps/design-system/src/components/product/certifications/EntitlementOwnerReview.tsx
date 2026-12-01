'use client';

import * as React from 'react';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PlaylistAddCheckOutlined from '@mui/icons-material/PlaylistAddCheckOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import {
  Avatar,
  Button,
  Checkbox,
  DataTable,
  Dialog,
  Drawer,
  EmptyState,
  IconTile,
  IdentityCell,
  InfoBanner,
  Input,
  Meter,
  Select,
  StatusChip,
  Tooltip,
  useToast,
  type Column,
} from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDate, formatDateTime } from '@/lib/datetime';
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
import {
  DECISION_LABEL,
  DecisionChip,
  DecisionForm,
  DecisionMark,
  EMPTY_DRAFT,
  SodAnalysis,
  draftComplete,
  type DecisionDraft,
} from './ReviewParts';
import { RiskScoreChip } from '@/components/product/directory/RiskScoreChip';

/** Not used for this long, the access is probably not needed: the reviewer should see it. */
const STALE_DAYS = 60;

type Entitlement = OwnedEntitlement & { selfExcluded: number };

/**
 * The reviewer's side of an Entitlement Owner Review, in the product's shape.
 *
 * The page lists the reviewer's entitlements with how far each is reviewed. Review Items opens a
 * drawer for one entitlement: its accounts on the left, the selected account's decision on the
 * right (Approve, Reject or Reassign, always with a justification), and Save and Next to walk the
 * list without closing it. Bulk Action turns the list into checkboxes for one decision on many.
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
  const [lockOpen, setLockOpen] = React.useState(false);
  const [extendOpen, setExtendOpen] = React.useState(false);
  const [extendDays, setExtendDays] = React.useState('7');
  const [extraDays, setExtraDays] = React.useState(0);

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

  if (loaded && !campaign) {
    return (
      <div className="grid h-full place-items-center">
        <EmptyState icon={<CampaignOutlined />} title="Review Not Found" description="This review is no longer assigned to you." size="md" />
      </div>
    );
  }
  if (!campaign) {
    return (
      <div className="flex h-full flex-col">
        <div className="h-10 w-64 animate-pulse rounded-md bg-subtle" />
        <div className="mt-6 min-h-0 flex-1 animate-pulse rounded-lg bg-subtle" />
      </div>
    );
  }

  const locked = Boolean(state.submittedAt);
  const allItems = entitlements.flatMap((e) => e.items);
  const decidedCount = allItems.filter((i) => state.decisions[i.id]).length;
  const count = (d: OwnerDecision) => allItems.filter((i) => state.decisions[i.id]?.decision === d).length;
  const startsOn = campaign.createdOn;
  const duration = campaign.timeline.reviewDurationDays + extraDays;
  const dueOn = new Date(Date.parse(startsOn) + duration * 86400000).toISOString();
  const remaining = Math.max(0, Math.ceil((Date.parse(dueOn) - Date.now()) / 86400000));
  const allDecided = allItems.length > 0 && decidedCount === allItems.length;
  const fallbackName = campaign.fallbackReviewerId ? getUserIdentity(campaign.fallbackReviewerId)?.name : undefined;

  const q = query.trim().toLowerCase();
  const rows = entitlements
    .filter((e) => !q || `${e.entitlement.name} ${e.entitlement.applicationName}`.toLowerCase().includes(q))
    .map((e) => ({ ...e, id: e.entitlement.id }));
  const open = entitlements.find((e) => e.entitlement.id === openId) ?? null;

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
      render: (r) => (
        <span className="block truncate font-mono text-caption text-text-secondary">
          {r.entitlement.name.replace(/\s+/g, '_').toLowerCase()}
        </span>
      ),
    },
    {
      id: 'risk',
      header: 'Risk Score',
      width: 140,
      sortable: true,
      value: (r) => r.entitlement.risk,
      render: (r) => <RiskScoreChip score={r.entitlement.risk} />,
    },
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
        return (
          <Meter
            size="sm"
            tone={done === r.items.length ? 'success' : 'brand'}
            value={done}
            max={r.items.length}
            label={`${done} of ${r.items.length} accounts reviewed`}
          />
        );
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

  return (
    <div className="-mx-8 -my-6 flex h-[calc(100%+3rem)] flex-col bg-canvas">
      {/* Header: the campaign, how long is left, and more time when the admin allows it. */}
      <div className="shrink-0 border-b border-border bg-canvas px-5 py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={campaign.name} size="md" icon={<CampaignOutlined sx={{ fontSize: 20 }} />} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-h4 text-text-primary">{campaign.name}</h1>
                <StatusChip dot={false} intent="neutral" label="Entitlement Owner" />
              </div>
              <p className="mt-px flex items-center gap-1.5 text-body-sm text-text-secondary">
                <CalendarTodayOutlined sx={{ fontSize: 14 }} className="shrink-0 text-icon" aria-hidden />
                {formatDate(startsOn)} – {formatDate(dueOn)}
                {reviewer && <span className="text-text-tertiary">• Reviewing as {reviewer.name}</span>}
              </p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-3">
            <div className="w-[168px]">
              <Meter
                size="sm"
                tone={remaining <= 2 ? 'warning' : 'success'}
                value={remaining}
                max={Math.max(duration, 1)}
                label={`${remaining} day${remaining === 1 ? '' : 's'} remaining`}
              />
            </div>
            {campaign.timeline.allowReviewersToExtend && !locked && (
              <Button variant="secondary" startIcon={<EventAvailableOutlined />} onClick={() => setExtendOpen(true)}>
                Extend Timeline
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Progress across every entitlement, and the action that ends the review. */}
      <div className="flex shrink-0 items-center gap-4 border-b border-border bg-subtle px-5 py-3">
        <h2 className="min-w-0 flex-1 text-h5 text-text-primary">Access Review</h2>
        <div className="w-[220px] shrink-0">
          <Meter size="sm" tone="brand" value={decidedCount} max={Math.max(allItems.length, 1)} label={`${decidedCount} of ${allItems.length} items reviewed`} />
        </div>
        {locked ? (
          <StatusChip intent="success" label="Locked" />
        ) : (
          <Tooltip title={allDecided ? '' : 'Review every item first'} placement="bottom">
            <span className="inline-flex">
              <Button startIcon={<LockOutlined />} disabled={!allDecided} onClick={() => setLockOpen(true)}>
                Lock Certification
              </Button>
            </span>
          </Tooltip>
        )}
      </div>

      <div className="flex min-h-0 flex-1 flex-col px-5 pt-4">
        <div className="mb-3 shrink-0">
          {locked ? (
            <InfoBanner
              tone="success"
              description={`Locked ${formatDateTime(state.submittedAt as string)}. ${count('reject')} rejected access item${count('reject') === 1 ? ' is' : 's are'} being removed.`}
            />
          ) : (
            <InfoBanner description="Review each entitlement you own: decide for every account that holds it, then lock the certification." />
          )}
        </div>
        <div className="mb-3 flex shrink-0 items-center gap-3">
          <div className="min-w-[220px] max-w-sm flex-1">
            <Input
              size="sm"
              placeholder="Search entitlements e.g. Super Admin"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              aria-label="Search Entitlements"
            />
          </div>
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col pb-4">
          <DataTable
            layout="fixed"
            columns={columns}
            rows={rows}
            fillHeight
            onRowClick={(r) => setOpenId(r.entitlement.id)}
            emptyTitle={entitlements.length ? 'No Matching Entitlements' : 'Nothing to Review'}
            emptyMessage={entitlements.length ? 'Try a different search.' : 'None of the entitlements in this review are yours.'}
          />
        </div>
      </div>

      {open && (
        <ReviewItemsDrawer
          key={open.entitlement.id}
          entitlement={open}
          campaign={campaign}
          reviewerId={reviewer?.id ?? ''}
          decisions={state.decisions}
          locked={locked}
          fallbackName={fallbackName}
          onClose={() => setOpenId(null)}
          onDecide={(ids, decision, comment, to) => {
            setState({ ...decideItems(campaign.id, ids, decision, comment, to) });
            toast.success(
              ids.length === 1
                ? `Access ${DECISION_LABEL[decision].toLowerCase()}.`
                : `${ids.length} access items ${DECISION_LABEL[decision].toLowerCase()}.`,
            );
          }}
        />
      )}

      <Dialog
        open={lockOpen}
        onClose={() => setLockOpen(false)}
        title="Lock Certification"
        confirmLabel="Lock"
        cancelLabel="Cancel"
        onConfirm={() => {
          setState({ ...submitReview(campaign.id) });
          setLockOpen(false);
          toast.success('Certification locked.');
        }}
      >
        <p className="text-body-sm text-text-secondary">
          {count('approve')} approved, {count('reject')} rejected and {count('reassign')} reassigned. Rejected access is removed,
          reassigned items go to their new reviewer, and the decisions can no longer be changed.
        </p>
      </Dialog>

      <Dialog
        open={extendOpen}
        onClose={() => setExtendOpen(false)}
        title="Extend Timeline"
        confirmLabel="Extend"
        cancelLabel="Cancel"
        onConfirm={() => {
          setExtraDays(extraDays + Number(extendDays));
          setExtendOpen(false);
          toast.success(`Timeline extended by ${extendDays} days.`);
        }}
      >
        <p className="mb-4 text-body-sm text-text-secondary">Decisions already made stay as they are.</p>
        <Select
          label="Add"
          size="sm"
          value={extendDays}
          onChange={setExtendDays}
          options={[
            { value: '3', label: '3 days' },
            { value: '7', label: '7 days' },
            { value: '14', label: '14 days' },
          ]}
        />
      </Dialog>
    </div>
  );
}

/* ------------------------------------------------------------------ drawer */

interface DrawerProps {
  entitlement: Entitlement;
  campaign: Certification;
  reviewerId: string;
  decisions: ReturnType<typeof reviewState>['decisions'];
  locked: boolean;
  fallbackName?: string;
  onClose: () => void;
  onDecide: (ids: string[], decision: OwnerDecision, comment: string, to?: { id: string; name: string }) => void;
}

/**
 * One entitlement's review items: accounts on the left, the decision on the right. Save keeps
 * the reviewer on the account; Save and Next moves to the next undecided one, so a list can be
 * worked top to bottom without closing anything.
 */
function ReviewItemsDrawer({ entitlement, campaign, reviewerId, decisions, locked, fallbackName, onClose, onDecide }: DrawerProps) {
  const items = entitlement.items;
  const [search, setSearch] = React.useState('');
  const [bulk, setBulk] = React.useState(false);
  const [checked, setChecked] = React.useState<string[]>([]);
  const firstPending = items.find((i) => !decisions[i.id]) ?? items[0];
  const [activeId, setActiveId] = React.useState(firstPending?.id ?? '');
  const active = items.find((i) => i.id === activeId) ?? items[0];

  const saved = active ? decisions[active.id] : undefined;
  const [draft, setDraft] = React.useState<DecisionDraft>(EMPTY_DRAFT);

  // A different account (or bulk mode) starts from what was saved for it, or blank.
  React.useEffect(() => {
    const s = !bulk && active ? decisions[active.id] : undefined;
    setDraft(s ? { decision: s.decision, justification: s.comment ?? '', reassignTo: s.reassignedTo?.id ?? '' } : EMPTY_DRAFT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, bulk]);

  const q = search.trim().toLowerCase();
  const shown = items.filter((i) => !q || [i.identityName, i.accountName, i.email].some((v) => v?.toLowerCase().includes(q)));
  const people = listUserIdentities()
    .filter((u) => u.kind === 'internal' && u.id !== reviewerId)
    .map((u) => ({ id: u.id, name: u.name }));
  const targets = bulk ? checked : active ? [active.id] : [];
  const canSave = !locked && targets.length > 0 && draftComplete(draft);

  const save = (next: boolean) => {
    if (!canSave || !draft.decision) return;
    onDecide(targets, draft.decision, draft.justification, people.find((p) => p.id === draft.reassignTo));
    if (bulk) {
      setChecked([]);
      setDraft(EMPTY_DRAFT);
      return;
    }
    if (next) {
      const at = items.findIndex((i) => i.id === activeId);
      const pending = (i: OwnerReviewItem) => !decisions[i.id] && i.id !== activeId;
      const nextItem = items.slice(at + 1).find(pending) ?? items.find(pending);
      if (nextItem) setActiveId(nextItem.id);
      else onClose();
    }
  };

  const allShownChecked = shown.length > 0 && shown.every((i) => checked.includes(i.id));
  const label = (i: OwnerReviewItem) => i.identityName ?? i.accountName;

  const footer = locked ? (
    <div className="flex justify-end">
      <Button variant="secondary" onClick={onClose}>
        Close
      </Button>
    </div>
  ) : (
    <div className="flex items-center justify-end gap-2">
      <Button variant="secondary" onClick={onClose}>
        Cancel
      </Button>
      {bulk ? (
        <Button disabled={!canSave} onClick={() => save(false)}>
          {checked.length > 0 ? `Apply to ${checked.length} ${checked.length === 1 ? 'Account' : 'Accounts'}` : 'Apply'}
        </Button>
      ) : (
        <>
          <Button variant="secondary" disabled={!canSave} onClick={() => save(false)}>
            Save
          </Button>
          <Button disabled={!canSave} endIcon={<ChevronRight />} onClick={() => save(true)}>
            {draft.decision === 'reassign' ? 'Reassign and Next' : 'Save and Next'}
          </Button>
        </>
      )}
    </div>
  );

  return (
    <Drawer
      open
      onClose={onClose}
      width={1040}
      disablePadding
      icon={<ShieldOutlined />}
      title={entitlement.entitlement.name}
      subtitle="Entitlement Review"
      footer={footer}
    >
      <div className="flex h-full min-h-0">
        {/* Accounts holding the entitlement. */}
        <aside className="flex w-[320px] shrink-0 flex-col border-r border-border">
          <div className="shrink-0 space-y-3 border-b border-border-subtle p-4">
            <div className="flex items-center gap-2">
              <h3 className="text-body-strong text-text-primary">Accounts ({items.length})</h3>
              <StatusChip dot={false} intent="neutral" label={entitlement.entitlement.applicationName} />
            </div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  size="sm"
                  placeholder="Search accounts e.g. Emily Davis"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                  aria-label="Search Accounts"
                />
              </div>
              {campaign.outcome.bulkAction && !locked && (
                <Tooltip title={bulk ? 'Exit Bulk Action' : 'Bulk Action'}>
                  <button
                    type="button"
                    aria-pressed={bulk}
                    aria-label="Bulk Action"
                    onClick={() => {
                      setBulk(!bulk);
                      setChecked([]);
                    }}
                    className={[
                      'grid h-8 w-8 shrink-0 place-items-center rounded-md border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
                      bulk ? 'border-brand bg-brand-subtle text-brand' : 'border-border text-icon hover:bg-surface-hover',
                    ].join(' ')}
                  >
                    <PlaylistAddCheckOutlined sx={{ fontSize: 18 }} />
                  </button>
                </Tooltip>
              )}
            </div>
            {bulk && (
              <Checkbox
                checked={allShownChecked}
                indeterminate={!allShownChecked && shown.some((i) => checked.includes(i.id))}
                onChange={(v) => setChecked(v ? shown.map((i) => i.id) : [])}
                label="Select All"
              />
            )}
          </div>
          <ul className="ds-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
            {shown.map((i) => {
              const isActive = !bulk && i.id === active?.id;
              return (
                <li key={i.id}>
                  <button
                    type="button"
                    aria-current={isActive}
                    onClick={() =>
                      bulk
                        ? setChecked(checked.includes(i.id) ? checked.filter((x) => x !== i.id) : [...checked, i.id])
                        : setActiveId(i.id)
                    }
                    className={[
                      'flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
                      isActive ? 'bg-brand-subtle' : 'hover:bg-surface-hover',
                    ].join(' ')}
                  >
                    {bulk && <Checkbox checked={checked.includes(i.id)} presentational />}
                    <Avatar name={label(i)} size="xs" kind={i.identityName ? 'person' : 'entity'} />
                    <span className="min-w-0 flex-1 truncate text-body-sm text-text-primary">{label(i)}</span>
                    <DecisionMark decision={decisions[i.id]?.decision} />
                    {!bulk && <ChevronRight sx={{ fontSize: 18 }} className="shrink-0 text-icon" aria-hidden />}
                  </button>
                </li>
              );
            })}
          </ul>
        </aside>

        {/* The decision. */}
        <section className="ds-scroll min-w-0 flex-1 overflow-y-auto p-5">
          {entitlement.selfExcluded > 0 && (
            <div className="mb-4">
              <InfoBanner
                description={`Your own access to ${entitlement.entitlement.name} is left out. ${fallbackName ?? 'Another reviewer'} decides it, so no one certifies their own access.`}
              />
            </div>
          )}

          {bulk && checked.length === 0 ? (
            <div className="grid h-full place-items-center">
              <EmptyState
                icon={<PlaylistAddCheckOutlined />}
                title="Select Accounts"
                description="Select accounts on the left to make one decision for all of them."
                size="md"
              />
            </div>
          ) : (
            <div className="space-y-4">
              {/* Who is being decided on. */}
              {bulk ? (
                <h3 className="text-h5 text-text-primary">
                  {checked.length} Account{checked.length === 1 ? '' : 's'} Selected
                </h3>
              ) : (
                active && (
                  <div className="flex items-start justify-between gap-3">
                    {active.identityName ? (
                      <IdentityCell name={active.identityName} email={active.email || undefined} />
                    ) : (
                      <IdentityCell
                        name={active.accountName}
                        kind="entity"
                        trailing={<StatusChip dot={false} intent="warning" label="Not Linked" />}
                      />
                    )}
                    <DecisionChip decision={saved?.decision} />
                  </div>
                )
              )}

              <DecisionForm draft={draft} onChange={setDraft} people={people} locked={locked} />

              {/* What an owner needs to decide well, which the product does not show. */}
              {!bulk && active && (
                <div className="rounded-lg border border-border">
                  <h4 className="border-b border-border-subtle px-4 py-3 text-body-sm-strong text-text-primary">Access Context</h4>
                  <dl className="grid grid-cols-2 gap-x-6 gap-y-3 px-4 py-3">
                    <div>
                      <dt className="text-caption text-text-secondary">Job Title</dt>
                      <dd className="text-body-sm text-text-primary">{active.jobTitle || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-caption text-text-secondary">Department</dt>
                      <dd className="text-body-sm text-text-primary">{active.department || '—'}</dd>
                    </div>
                    <div>
                      <dt className="text-caption text-text-secondary">Account</dt>
                      <dd className="truncate text-body-sm text-text-primary">{active.accountName}</dd>
                    </div>
                    <div>
                      <dt className="text-caption text-text-secondary">Last Used</dt>
                      <dd className="text-body-sm text-text-primary">
                        {daysSince(active.lastUsedAt) >= STALE_DAYS ? (
                          <StatusChip dot={false} intent="warning" label={`${daysSince(active.lastUsedAt)} Days Ago`} />
                        ) : (
                          `${daysSince(active.lastUsedAt)} days ago`
                        )}
                      </dd>
                    </div>
                  </dl>
                </div>
              )}

              {!bulk && active && <SodAnalysis identityName={active.identityName} />}
            </div>
          )}
        </section>
      </div>
    </Drawer>
  );
}
