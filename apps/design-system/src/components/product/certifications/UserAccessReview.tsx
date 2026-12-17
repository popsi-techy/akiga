'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import ChevronRight from '@mui/icons-material/ChevronRight';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import PlaylistAddCheckOutlined from '@mui/icons-material/PlaylistAddCheckOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Avatar, Button, Checkbox, EmptyState, InfoBanner, Input, Meter, Modal, QuickFilter, StatusChip, Tabs, Tooltip, useToast } from '@ds/components';
import { ApplicationIcon } from '@/components/product/directory/appResources';
import { RiskDot } from '@/components/product/directory/RiskScoreChip';
import { getCertification, type Certification } from '@/data/certifications';
import { listUserIdentities } from '@/data/directory';
import { decideItems, reviewState } from '@/data/entitlement-owner-review';
import { listReviews } from '@/data/sod';
import { REVIEW_TYPES, decisionOf, progressOf, rejectEffect, settledBy, unitOf, unitsOfRole, type AccessItem, type ReviewTypeId, type UserAccess } from '@/data/user-access-items';
import { managerReview, verificationOf, type DirectReport } from '@/data/user-manager-review';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { formatDateTime } from '@/lib/datetime';
import { riskTier } from '@/lib/risk';
import { AccessItemPane, ApplicationPane, throughText } from './AccessItemPane';
import { AccessSummaryDrawer } from './AccessSummaryDrawer';
import { RejectNotice, TYPE_ICON, countByType, countOf, typeLabel } from './accessReviewParts';
import { CONDITIONAL_DECISIONS, DECISION_LABEL, DecisionForm, DecisionMark, EMPTY_DRAFT, draftComplete, type DecisionDraft } from './ReviewParts';
import { ReviewLoading, ReviewNotFound, useReviewExtension } from './ReviewShell';

type Tab = 'all' | 'application' | ReviewTypeId;
type Filter = 'pending' | 'high-risk';

const appKey = (applicationId: string) => `app:${applicationId}`;

interface Group {
  id: string;
  label: string;
  /** The group is an application, which opens as an item of its own. */
  applicationId?: string;
  items: AccessItem[];
}

/** What a row says under its name: its type or application, and how it connects to other access. */
function captionOf(access: UserAccess, item: AccessItem, showApp: boolean): string {
  const parts = [showApp && item.applicationName ? item.applicationName : typeLabel(item.type)];
  if (item.roleId) parts.push(countOf(unitsOfRole(access, item.roleId).length, 'entitlement'));
  if (item.type === 'entitlement') {
    const roles = (unitOf(access, item)?.paths ?? []).filter((p) => p.kind !== 'direct' && !p.ended);
    if (roles.length) parts.push(item.decidable ? `Also t${throughText(access, item).slice(1)}` : throughText(access, item));
  }
  if ((item.inactiveDays ?? 0) >= 90) parts.push(`Unused for ${countOf(item.inactiveDays!, 'day')}`);
  return parts.join(' · ');
}

const rowClass = (isActive: boolean) =>
  [
    'flex min-w-0 flex-1 items-center gap-2.5 rounded-md border px-2.5 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
    isActive ? 'border-brand bg-surface' : 'border-transparent hover:bg-surface-hover',
  ].join(' ');

/**
 * All the access one direct report holds, on one page: roles, then each application with its
 * account, entitlements and licenses. The list is on the left; what the chosen item is connected to
 * and the decision are on the right. Each grant is decided once (PDR-0010).
 */
export function UserAccessReview({ campaignId, identityId }: { campaignId: string; identityId: string }) {
  const toast = useToast();
  const router = useRouter();
  const [campaign, setCampaign] = React.useState<Certification | null | undefined>(undefined);
  const [reports, setReports] = React.useState<DirectReport[]>([]);
  const [managerId, setManagerId] = React.useState('');
  const [state, setState] = React.useState<ReturnType<typeof reviewState>>({ decisions: {} });
  const [tab, setTab] = React.useState<Tab>('all');
  const [filter, setFilter] = React.useState<Filter | null>(null);
  const [query, setQuery] = React.useState('');
  const [activeId, setActiveId] = React.useState('');
  // Kept per item, so opening a connected item and coming back loses nothing.
  const [drafts, setDrafts] = React.useState<Record<string, DecisionDraft>>({});
  const [selected, setSelected] = React.useState<string[]>([]);
  const [bulk, setBulk] = React.useState<DecisionDraft | null>(null);
  const [summaryOpen, setSummaryOpen] = React.useState(false);
  const { extraDays } = useReviewExtension(campaignId);
  const paneRef = React.useRef<HTMLElement>(null);

  // Store-backed: read after mount.
  React.useEffect(() => {
    const c = getCertification(campaignId);
    if (c) {
      const review = managerReview(c);
      const verified = verificationOf(c.id);
      const mine = (review?.reports ?? []).filter((r) => verified[r.identity.id] === 'mine');
      const s = reviewState(c.id);
      setReports(mine);
      setManagerId(review?.managerId ?? '');
      setState(s);
      const access = mine.find((r) => r.identity.id === identityId)?.access;
      const first = access?.items.find((i) => i.decidable && !decisionOf(access, i, s.decisions)) ?? access?.items[0];
      setActiveId(first?.id ?? '');
    }
    setCampaign(c);
  }, [campaignId, identityId]);
  React.useEffect(() => {
    if (paneRef.current) paneRef.current.scrollTop = 0;
  }, [activeId]);

  const at = reports.findIndex((r) => r.identity.id === identityId);
  const report = reports[at];
  useSetBreadcrumbs([
    { label: 'Access Certification', href: '/iga/reviewer/access-certification' },
    { label: campaign?.name ?? 'Review', href: `/iga/reviewer/access-certification/${campaignId}` },
    { label: report?.identity.name ?? 'User Identity' },
  ]);

  if (campaign === undefined) return <ReviewLoading />;
  if (!campaign || !report) return <ReviewNotFound />;

  const { identity, access } = report;
  const { decisions } = state;
  const locked = Boolean(state.submittedAt);
  const progress = progressOf(access, decisions);
  const conflict = listReviews().some((r) => r.userName === identity.name && r.status !== 'completed');
  const campaignEnd = new Date(Date.parse(campaign.createdOn) + (campaign.timeline.reviewDurationDays + extraDays) * 86400000).toISOString();
  const options = campaign.outcome.conditionalCertification ? CONDITIONAL_DECISIONS : undefined;
  const people = listUserIdentities()
    .filter((u) => u.kind === 'internal' && u.id !== managerId && u.id !== identity.id)
    .map((u) => ({ id: u.id, name: u.name, email: u.email }));
  const go = (id: string) => router.push(`/iga/reviewer/access-certification/${campaignId}/${id}`);
  const next = reports[at + 1];

  // ---- the list ---------------------------------------------------------------

  const q = query.trim().toLowerCase();
  const isPending = (i: AccessItem) => i.decidable && !decisionOf(access, i, decisions);
  const isHighRisk = (i: AccessItem) => i.risk != null && ['high', 'critical'].includes(riskTier(i.risk));
  const visible = (i: AccessItem) =>
    (!q || `${i.name} ${i.applicationName ?? ''} ${typeLabel(i.type)}`.toLowerCase().includes(q)) &&
    (filter === 'pending' ? isPending(i) : filter === 'high-risk' ? isHighRisk(i) : true);
  const inTab = access.items.filter((i) => tab === 'all' || (tab === 'application' ? Boolean(i.applicationId) : i.type === tab));
  const shown = inTab.filter(visible);

  const byApp: Group[] = access.applications.map((a) => ({ id: appKey(a.id), label: a.name, applicationId: a.id, items: shown.filter((i) => i.applicationId === a.id) }));
  const groups: Group[] = (
    tab === 'all'
      ? [{ id: 'roles', label: 'Roles', items: shown.filter((i) => i.roleId) }, ...byApp]
      : tab === 'application'
        ? byApp
        : [
            { id: 'own', label: 'To Review', items: shown.filter((i) => i.decidable) },
            { id: 'role', label: 'Granted by Roles', items: shown.filter((i) => !i.decidable) },
          ]
  ).filter((g) => g.items.length > 0);
  const order = groups.flatMap((g) => g.items);

  const tabs = [
    { value: 'all', label: 'All Access', count: access.items.length },
    ...(access.applications.length ? [{ value: 'application', label: 'Applications', count: access.applications.length }] : []),
    ...REVIEW_TYPES.map((t) => ({ value: t.id, label: t.plural, count: access.items.filter((i) => i.type === t.id).length })).filter((t) => t.count > 0),
  ];

  /** Shows an item, clearing whatever hides it. The Applications tab lists no single items. */
  const reveal = (id: string) => {
    const hidden = id.startsWith('app:') ? !groups.some((g) => g.id === id) : tab === 'application' || !order.some((i) => i.id === id);
    if (hidden) {
      setTab('all');
      setFilter(null);
      setQuery('');
    }
    setActiveId(id);
  };

  // ---- deciding ---------------------------------------------------------------

  const activeApp = activeId.startsWith('app:') ? activeId.slice(4) : null;
  const active = access.items.find((i) => i.id === activeId);
  const targets = activeApp ? access.items.filter((i) => i.applicationId === activeApp && i.decidable) : active?.decidable ? [active] : [];
  const saved = active ? decisions[active.id] : undefined;
  const draft: DecisionDraft =
    drafts[activeId] ??
    (saved ? { decision: saved.decision, justification: saved.comment ?? '', reassignTo: saved.reassignedTo?.id ?? '', validUntil: saved.validUntil ?? '' } : EMPTY_DRAFT);
  // An item that goes with its rejected account, or follows a role, has no decision of its own.
  const hasForm = Boolean(activeApp || (active?.decidable && !settledBy(access, active, decisions)));
  const canSave = !locked && hasForm && draftComplete(draft);

  const record = (ids: string[], d: DecisionDraft) => {
    if (!d.decision) return decisions;
    const s = decideItems(campaign.id, ids, d.decision, d.justification, people.find((p) => p.id === d.reassignTo), d.validUntil);
    setState({ ...s });
    setDrafts((cur) => Object.fromEntries(Object.entries(cur).filter(([k]) => !ids.includes(k) && k !== activeId)));
    const what = ids.length === 1 ? access.items.find((i) => i.id === ids[0])?.name : countOf(ids.length, 'item');
    toast.success(`${what} ${DECISION_LABEL[d.decision].toLowerCase()}.`);
    return s.decisions;
  };

  /** Goes to the next undecided item, in the list's order first, or to the outcome when none is left. */
  const moveOn = (after: typeof decisions, done: string[]) => {
    const list = tab === 'application' ? access.items : [...order, ...access.items];
    const from = list.reduce((last, i, n) => (done.includes(i.id) && n < Math.max(order.length, 1) ? n : last), -1);
    const open = (i: AccessItem) => i.decidable && !decisionOf(access, i, after);
    const to = list.slice(from + 1).find(open) ?? list.find(open);
    if (to) reveal(tab === 'application' && to.applicationId ? appKey(to.applicationId) : to.id);
    else setSummaryOpen(true);
  };

  const save = (advance: boolean) => {
    if (!canSave) return;
    const ids = targets.map((t) => t.id);
    const after = record(ids, draft);
    if (advance) moveOn(after, ids);
  };

  const openRole = (roleId: string) => {
    const role = access.items.find((i) => i.roleId === roleId);
    if (role) reveal(role.id);
  };

  const selectable = (i: AccessItem) => !locked && campaign.outcome.bulkAction && i.decidable && !settledBy(access, i, decisions);
  const toggle = (ids: string[], on: boolean) => setSelected((cur) => (on ? [...new Set([...cur, ...ids])] : cur.filter((x) => !ids.includes(x))));
  const picked = access.items.filter((i) => selected.includes(i.id) && selectable(i));

  const pane = {
    access,
    decisions,
    draft,
    onDraft: (d: DecisionDraft) => setDrafts((cur) => ({ ...cur, [activeId]: d })),
    locked,
    people,
    options,
    campaignEnd,
    onOpen: reveal,
    onOpenRole: openRole,
  };

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col bg-canvas">
      <div className="ds-gutter-x-tight flex shrink-0 flex-wrap items-center justify-between gap-4 pb-1 pt-3">
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={identity.name} size="md" kind="person" />
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2.5">
              <h1 className="text-h3 text-text-primary">{identity.name}</h1>
              {conflict && <StatusChip intent="danger" label="Open SoD Violation" />}
              {locked && <StatusChip intent="success" label="Locked" />}
            </div>
            <p className="mt-px truncate text-body-sm text-text-secondary">{[identity.email, identity.jobTitle, identity.department].filter(Boolean).join(' · ')}</p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-3">
          <div className="w-[180px]">
            <Meter
              size="sm"
              tone={progress.reviewed === progress.total ? 'success' : 'brand'}
              value={progress.reviewed}
              max={Math.max(progress.total, 1)}
              label={`${progress.reviewed} of ${progress.total} items reviewed`}
            />
          </div>
          <Button variant="secondary" startIcon={<ChecklistOutlined />} onClick={() => setSummaryOpen(true)}>
            View Outcome
          </Button>
          <div className="flex items-center gap-1.5">
            <Tooltip title={at > 0 ? `Previous: ${reports[at - 1].identity.name}` : ''}>
              <span className="inline-flex">
                <Button variant="secondary" iconOnly aria-label="Previous user identity" disabled={at <= 0} onClick={() => go(reports[at - 1].identity.id)}>
                  <ChevronLeft />
                </Button>
              </span>
            </Tooltip>
            <Tooltip title={next ? `Next: ${next.identity.name}` : ''}>
              <span className="inline-flex">
                <Button variant="secondary" iconOnly aria-label="Next user identity" disabled={!next} onClick={() => next && go(next.identity.id)}>
                  <ChevronRight />
                </Button>
              </span>
            </Tooltip>
          </div>
        </div>
      </div>

      <div className="ds-gutter-x-tight shrink-0 border-b border-border">
        <Tabs
          aria-label="Types of access"
          noBorder
          items={tabs}
          value={tab}
          onChange={(v) => {
            setTab(v as Tab);
            setFilter(null);
            const first = v === 'application' ? appKey(access.applications[0].id) : access.items.find((i) => i.type === v)?.id;
            if (first) setActiveId(first);
          }}
        />
      </div>

      {locked && (
        <div className="ds-gutter-x-tight shrink-0 pt-3">
          <InfoBanner tone="success" description={`Locked ${formatDateTime(state.submittedAt as string)}. The decisions can no longer be changed.`} />
        </div>
      )}

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-[400px] shrink-0 flex-col border-r border-border" aria-label="Access to review">
          <div className="flex shrink-0 items-center gap-2 border-b border-border-subtle p-3">
            <div className="min-w-0 flex-1">
              <Input
                size="sm"
                placeholder="Search e.g. GitHub"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                aria-label="Search access"
              />
            </div>
            <QuickFilter<Filter>
              ariaLabel="Filter access"
              options={[
                { value: 'pending', label: 'Pending', count: inTab.filter(isPending).length },
                { value: 'high-risk', label: 'High Risk', count: inTab.filter(isHighRisk).length },
              ]}
              value={filter}
              onChange={setFilter}
            />
          </div>
          <div className="ds-scroll relative min-h-0 flex-1 overflow-y-auto p-2">
            {groups.length === 0 && (
              <EmptyState
                icon={<SearchOutlined />}
                title={filter === 'pending' && !q ? 'Everything Here Is Reviewed' : 'No Matching Access'}
                description={filter === 'pending' && !q ? 'Clear the filter to see every decision.' : 'Try a different search or filter.'}
              />
            )}
            {groups.map((g) => {
              const ids = g.items.filter(selectable).map((i) => i.id);
              const on = ids.filter((id) => selected.includes(id)).length;
              const own = g.items.filter((i) => i.decidable);
              const done = own.filter((i) => decisionOf(access, i, decisions)).length;
              const count = own.length > 0 && <span className="shrink-0 text-caption tabular-nums text-text-secondary">{`${done} of ${own.length}`}</span>;
              return (
                <section key={g.id} aria-label={g.label} className="mb-3 last:mb-0">
                  <div className="flex items-center gap-1 pl-2">
                    {ids.length > 0 ? (
                      <Checkbox checked={on === ids.length} indeterminate={on > 0 && on < ids.length} onChange={(v) => toggle(ids, v)} ariaLabel={`Select everything in ${g.label}`} />
                    ) : (
                      <span className="w-[18px] shrink-0" aria-hidden />
                    )}
                    {g.applicationId ? (
                      <button type="button" aria-current={activeId === g.id} onClick={() => setActiveId(g.id)} className={rowClass(activeId === g.id)}>
                        <ApplicationIcon id={g.applicationId} name={g.label} size={20} />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-body-sm-strong text-text-primary">{g.label}</span>
                          {tab === 'application' && <span className="block truncate text-caption text-text-secondary">{countByType(g.items)}</span>}
                        </span>
                        {count}
                      </button>
                    ) : (
                      <div className="flex flex-1 items-center justify-between px-2.5 py-2">
                        <h2 className="text-body-sm-strong text-text-primary">{g.label}</h2>
                        {count}
                      </div>
                    )}
                  </div>
                  {tab !== 'application' && (
                    <ul className="space-y-0.5">
                      {g.items.map((i) => (
                        // What sits on an account is set in under it.
                        <li key={i.id} className={`flex items-center gap-1 ${tab === 'all' && i.applicationId && i.type !== 'account' ? 'pl-8' : 'pl-2'}`}>
                          {selectable(i) ? (
                            <Checkbox checked={selected.includes(i.id)} onChange={(v) => toggle([i.id], v)} ariaLabel={`Select ${i.name}`} />
                          ) : (
                            <span className="grid w-[18px] shrink-0 place-items-center text-icon-subtle" aria-hidden>
                              {!i.decidable && <LinkOutlined sx={{ fontSize: 16 }} />}
                            </span>
                          )}
                          <button type="button" aria-current={i.id === activeId} onClick={() => setActiveId(i.id)} className={rowClass(i.id === activeId)}>
                            <span className="inline-flex shrink-0 text-icon" aria-hidden>
                              {TYPE_ICON[i.type]}
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="flex min-w-0 items-center gap-2 text-body-sm text-text-primary">
                                <span className="truncate">{i.name}</span>
                                {isHighRisk(i) && <RiskDot score={i.risk!} />}
                              </span>
                              <span className="block truncate text-caption text-text-secondary">{captionOf(access, i, tab !== 'all')}</span>
                            </span>
                            <DecisionMark decision={decisionOf(access, i, decisions)} />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              );
            })}
          </div>
          {picked.length > 0 && (
            <div className="flex shrink-0 items-center justify-between gap-3 border-t border-border px-4 py-3">
              <span className="text-body-sm text-text-primary">{picked.length} selected</span>
              <div className="flex items-center gap-2">
                <Button variant="tertiary" size="sm" onClick={() => setSelected([])}>
                  Clear
                </Button>
                <Button size="sm" startIcon={<PlaylistAddCheckOutlined />} onClick={() => setBulk(EMPTY_DRAFT)}>
                  Decide Together
                </Button>
              </div>
            </div>
          )}
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <section ref={paneRef} aria-label="Decision" className="ds-scroll relative min-h-0 flex-1 overflow-y-auto">
            <div className="mx-auto max-w-[880px] space-y-5 p-5">
              {activeApp ? <ApplicationPane key={activeId} applicationId={activeApp} {...pane} /> : active ? <AccessItemPane key={activeId} item={active} {...pane} /> : null}
            </div>
          </section>
          {!locked && (
            <div className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-5 py-3">
              {hasForm ? (
                <>
                  <Button variant="secondary" disabled={!canSave} onClick={() => save(false)}>
                    Save
                  </Button>
                  <Button disabled={!canSave} endIcon={<ChevronRight />} onClick={() => save(true)}>
                    Save and Next
                  </Button>
                </>
              ) : (
                <Button endIcon={<ChevronRight />} onClick={() => moveOn(decisions, [activeId])}>
                  Next
                </Button>
              )}
            </div>
          )}
        </div>
      </div>

      {bulk && (
        <Modal
          open
          onClose={() => setBulk(null)}
          icon={<PlaylistAddCheckOutlined />}
          title={`Decide on ${countOf(picked.length, 'Item')}`}
          subtitle={`One decision and one justification for ${countByType(picked)}.`}
          width={640}
          footer={
            <>
              <Button variant="secondary" onClick={() => setBulk(null)}>
                Cancel
              </Button>
              <Button
                disabled={!draftComplete(bulk)}
                onClick={() => {
                  const ids = picked.map((i) => i.id);
                  const after = record(ids, bulk);
                  setBulk(null);
                  setSelected([]);
                  moveOn(after, ids);
                }}
              >
                Save
              </Button>
            </>
          }
        >
          <DecisionForm
            draft={bulk}
            onChange={setBulk}
            people={people}
            framed={false}
            options={options}
            subject="grant"
            campaignEnd={campaignEnd}
            notice={
              bulk.decision === 'reject' ? (
                <RejectNotice
                  items={picked}
                  effect={rejectEffect(access, picked.map((i) => i.id), decisions)}
                  onOpenRole={(roleId) => {
                    setBulk(null);
                    openRole(roleId);
                  }}
                />
              ) : null
            }
          />
        </Modal>
      )}

      {summaryOpen && (
        <AccessSummaryDrawer
          access={access}
          decisions={decisions}
          name={identity.name}
          nextName={next?.identity.name}
          onClose={() => setSummaryOpen(false)}
          onOpen={(id) => {
            setSummaryOpen(false);
            reveal(id);
          }}
          onNext={() => {
            setSummaryOpen(false);
            if (next) go(next.identity.id);
            else router.push(`/iga/reviewer/access-certification/${campaignId}`);
          }}
        />
      )}
    </div>
  );
}
