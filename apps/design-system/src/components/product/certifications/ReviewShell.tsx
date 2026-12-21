'use client';

/**
 * The frame every owner-style review shares, whoever reviews: the campaign header with the days
 * left (and Extend Timeline when the admin allows it), the progress bar with Lock Certification,
 * the lock and extend dialogs, the loading and not-found states, and the review-items drawer
 * (items on the left, the decision on the right, Save and Next to walk the list, Bulk Action for
 * one decision on many).
 *
 * The Entitlement Owner, Application Owner, Role Owner and Orphan Account reviews are this frame
 * with their own table and their own items, so a fix here reaches all of them.
 */
import * as React from 'react';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import CampaignOutlined from '@mui/icons-material/CampaignOutlined';
import Badge from '@mui/icons-material/Badge';
import ChevronRight from '@mui/icons-material/ChevronRight';
import EventAvailableOutlined from '@mui/icons-material/EventAvailableOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PlaylistAddCheckOutlined from '@mui/icons-material/PlaylistAddCheckOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Avatar,
  Button,
  Card,
  Checkbox,
  Dialog,
  Drawer,
  EmptyState,
  InfoBanner,
  Input,
  Meter,
  Modal,
  Select,
  Skeleton,
  StatusChip,
  TextArea,
  Tooltip,
} from '@ds/components';
import { formatDate, formatDateTime } from '@/lib/datetime';
import type { Certification } from '@/data/certifications';
import type { OwnerDecision, reviewState } from '@/data/entitlement-owner-review';
import { DecisionChip, DecisionForm, DecisionMark, EMPTY_DRAFT, JUSTIFICATION_MAX, draftComplete, type DecisionDraft } from './ReviewParts';


export type Decisions = ReturnType<typeof reviewState>['decisions'];
export type Decide = (ids: string[], decision: OwnerDecision, comment: string, to?: { id: string; name: string }) => void;

const DAY = 86400000;

// ---- page states -------------------------------------------------------------

export function ReviewLoading() {
  return (
    <div className="flex h-full flex-col gap-6">
      <Skeleton width={256} height={40} radius="md" />
      <div className="min-h-0 flex-1">
        <Skeleton height="100%" radius="lg" />
      </div>
    </div>
  );
}

export function ReviewNotFound() {
  return (
    <div className="grid h-full place-items-center">
      <EmptyState icon={<CampaignOutlined />} title="Review Not Found" description="This review is no longer assigned to you." size="md" />
    </div>
  );
}

// ---- the page frame ----------------------------------------------------------

export interface ReviewPageProps {
  campaign: Certification;
  typeLabel: string;
  reviewerName?: string;
  /** "Access Review", or what this review decides. */
  heading: string;
  /** Items decided (or settled) and in all. */
  decided: number;
  total: number;
  locked: boolean;
  submittedAt?: string;
  /** What the banner says before locking, and after. */
  intro: string;
  lockedNote: string;
  /** The Lock dialog's summary of what locking does. */
  lockSummary: string;
  onLock: () => void;
  /** Search above the table. */
  search: { value: string; onChange: (v: string) => void; placeholder: string; label: string };
  children: React.ReactNode;
  /** The items drawer, when open. */
  drawer?: React.ReactNode;
  onExtended?: (days: number) => void;
}

export function ReviewPage({
  campaign,
  typeLabel,
  reviewerName,
  heading,
  decided,
  total,
  locked,
  submittedAt,
  intro,
  lockedNote,
  lockSummary,
  onLock,
  search,
  children,
  drawer,
  onExtended,
}: ReviewPageProps) {
  const [lockOpen, setLockOpen] = React.useState(false);
  const { extension, extraDays, extend } = useReviewExtension(campaign.id);
  const duration = campaign.timeline.reviewDurationDays + extraDays;
  const dueOn = new Date(Date.parse(campaign.createdOn) + duration * DAY).toISOString();
  const remaining = Math.max(0, Math.ceil((Date.parse(dueOn) - Date.now()) / DAY));
  const allDecided = total > 0 && decided === total;

  return (
    <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col bg-canvas">
      {/* The campaign, how long is left, and more time when the admin allows it. */}
      <div className="shrink-0 border-b border-border bg-canvas ds-gutter-x-tight py-2.5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex min-w-0 items-center gap-3">
            <Avatar name={campaign.name} size="md" icon={<CampaignOutlined sx={{ fontSize: 20 }} />} />
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-h3 text-text-primary">{campaign.name}</h1>
                <StatusChip dot={false} intent="neutral" label={typeLabel} />
              </div>
              <p className="mt-px flex items-center gap-1.5 text-body-sm text-text-secondary">
                <CalendarTodayOutlined sx={{ fontSize: 14 }} className="shrink-0 text-icon" aria-hidden />
                {formatDate(campaign.createdOn)} – {formatDate(dueOn)}
                {reviewerName && <span className="text-text-tertiary">• Reviewing as {reviewerName}</span>}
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
              <ExtendTimelineButton
                extension={extension}
                onExtend={(days, why) => {
                  extend(days, why);
                  onExtended?.(days);
                }}
              />
            )}
          </div>
        </div>
      </div>

      {/* Progress across every item, and the action that ends the review. */}
      <div className="flex shrink-0 items-center gap-4 border-b border-border bg-subtle ds-gutter-x-tight py-3">
        <h2 className="min-w-0 flex-1 text-h5 text-text-primary">{heading}</h2>
        <div className="w-[220px] shrink-0">
          <Meter size="sm" tone="brand" value={decided} max={Math.max(total, 1)} label={`${decided} of ${total} items reviewed`} />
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

      <div className="ds-gutter-x-tight flex min-h-0 flex-1 flex-col pt-4">
        <div className="mb-3 shrink-0">
          {locked && submittedAt ? (
            <InfoBanner tone="success" description={`Locked ${formatDateTime(submittedAt)}. ${lockedNote}`} />
          ) : (
            <InfoBanner description={intro} />
          )}
        </div>
        <div className="mb-3 flex shrink-0 items-center gap-3">
          <div className="min-w-[220px] max-w-sm flex-1">
            <Input
              size="sm"
              placeholder={search.placeholder}
              value={search.value}
              onChange={(e) => search.onChange(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              aria-label={search.label}
            />
          </div>
        </div>
        <div className="relative flex min-h-0 flex-1 flex-col pb-4">{children}</div>
      </div>

      {drawer}

      <Dialog
        open={lockOpen}
        onClose={() => setLockOpen(false)}
        title="Lock Certification"
        confirmLabel="Lock"
        cancelLabel="Cancel"
        onConfirm={() => {
          onLock();
          setLockOpen(false);
        }}
      >
        <p className="text-body-sm text-text-secondary">{lockSummary}</p>
      </Dialog>

    </div>
  );
}

// ---- the items drawer --------------------------------------------------------

export interface ReviewItemsDrawerProps<T> {
  items: T[];
  idOf: (item: T) => string;
  /** The name in the list, and how it leads (avatar or icon). */
  labelOf: (item: T) => string;
  leadingOf: (item: T) => React.ReactNode;
  /** A child item's parent id (an entitlement under its account): it is indented under it. */
  parentOf?: (item: T) => string | undefined;
  /** What the list search matches. */
  searchTextOf: (item: T) => string;
  /**
   * False when the item is already settled by another decision (an entitlement whose account
   * was rejected): it shows as rejected and cannot be decided on its own.
   */
  decidable?: (item: T) => boolean;
  decisions: Decisions;
  locked: boolean;
  bulk: boolean;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  /** "Accounts", "Members", "Orphan Accounts". */
  listTitle: string;
  listCount?: number;
  listChip?: React.ReactNode;
  searchPlaceholder: string;
  options: OwnerDecision[];
  /** Who a decision can be reassigned or linked to. */
  people: { id: string; name: string; email?: string }[];
  /** Pre-selects the person when Link is chosen (an orphan account's matching identity). */
  suggestedPerson?: (item: T) => string | undefined;
  /** The banner above the decision, for this drawer. */
  notice?: React.ReactNode;
  /** Who is being decided on, above the form. */
  renderSubject: (item: T) => React.ReactNode;
  /** What a reviewer needs to decide well, under the form. */
  renderContext: (item: T) => React.ReactNode;
  /** Shown instead of the form when the item is not decidable. */
  settledNote?: string;
  onClose: () => void;
  onDecide: Decide;
}

export function ReviewItemsDrawer<T>({
  items,
  idOf,
  labelOf,
  leadingOf,
  parentOf = () => undefined,
  searchTextOf,
  decidable = () => true,
  decisions,
  locked,
  bulk: bulkAllowed,
  title,
  subtitle,
  icon,
  listTitle,
  listCount,
  listChip,
  searchPlaceholder,
  options,
  people,
  suggestedPerson,
  notice,
  renderSubject,
  renderContext,
  settledNote,
  onClose,
  onDecide,
}: ReviewItemsDrawerProps<T>) {
  const settled = (i: T) => Boolean(decisions[idOf(i)]) || !decidable(i);
  const [search, setSearch] = React.useState('');
  const [bulk, setBulk] = React.useState(false);
  const [checked, setChecked] = React.useState<string[]>([]);
  const [activeId, setActiveId] = React.useState(() => {
    const first = items.find((i) => !settled(i)) ?? items[0];
    return first ? idOf(first) : '';
  });
  const active = items.find((i) => idOf(i) === activeId) ?? items[0];
  const saved = active ? decisions[idOf(active)] : undefined;
  const [draft, setDraft] = React.useState<DecisionDraft>(EMPTY_DRAFT);

  // A different item (or bulk mode) starts from what was saved for it, or blank.
  React.useEffect(() => {
    const s = !bulk && active ? decisions[idOf(active)] : undefined;
    setDraft(s ? { decision: s.decision, justification: s.comment ?? '', reassignTo: s.reassignedTo?.id ?? '' } : EMPTY_DRAFT);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeId, bulk]);

  const onDraft = (next: DecisionDraft) => {
    const suggested = active && suggestedPerson ? suggestedPerson(active) : undefined;
    setDraft(next.decision === 'link' && !next.reassignTo && suggested ? { ...next, reassignTo: suggested } : next);
  };

  const q = search.trim().toLowerCase();
  const shown = items.filter((i) => !q || searchTextOf(i).toLowerCase().includes(q));
  const targets = bulk ? checked : active && decidable(active) ? [idOf(active)] : [];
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
      const at = items.findIndex((i) => idOf(i) === activeId);
      // Rejecting an account settles the items under it, so the walk skips them too.
      const rejecting = draft.decision === 'reject' ? activeId : null;
      const pending = (i: T) => !decisions[idOf(i)] && idOf(i) !== activeId && decidable(i) && parentOf(i) !== rejecting;
      const nextItem = items.slice(at + 1).find(pending) ?? items.find(pending);
      if (nextItem) setActiveId(idOf(nextItem));
      else onClose();
    }
  };

  const bulkable = shown.filter(decidable);
  const allShownChecked = bulkable.length > 0 && bulkable.every((i) => checked.includes(idOf(i)));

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
          {checked.length > 0 ? `Apply to ${checked.length} ${checked.length === 1 ? 'Item' : 'Items'}` : 'Apply'}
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
    <Drawer open onClose={onClose} width={1040} disablePadding icon={icon} title={title} subtitle={subtitle} footer={footer}>
      <div className="flex h-full min-h-0">
        <aside className="flex w-[340px] shrink-0 flex-col border-r border-border">
          <div className="shrink-0 space-y-3 border-b border-border-subtle p-4">
            <div className="flex items-center gap-2">
              <h3 className="text-body-sm-strong text-text-primary">
                {listTitle} ({listCount ?? items.length})
              </h3>
              {listChip}
            </div>
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  size="sm"
                  placeholder={searchPlaceholder}
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                  aria-label={`Search ${listTitle}`}
                />
              </div>
              {bulkAllowed && !locked && (
                <Tooltip title={bulk ? 'Exit Bulk Action' : 'Bulk Action'}>
                  <Button
                    variant='secondary'
                    size="sm"
                    iconOnly
                    aria-pressed={bulk}
                    aria-label="Bulk Action"
                    onClick={() => {
                      setBulk(!bulk);
                      setChecked([]);
                    }}
                  >
                    <PlaylistAddCheckOutlined sx={{ fontSize: 18 }} />
                  </Button>
                </Tooltip>
              )}
            </div>
            {bulk && (
              <Checkbox
                checked={allShownChecked}
                indeterminate={!allShownChecked && bulkable.some((i) => checked.includes(idOf(i)))}
                onChange={(v) => setChecked(v ? bulkable.map(idOf) : [])}
                label="Select All"
              />
            )}
          </div>
          <ul className="ds-scroll min-h-0 flex-1 space-y-0.5 overflow-y-auto p-2">
            {shown.map((i) => {
              const id = idOf(i);
              const isActive = !bulk && id === (active ? idOf(active) : '');
              const can = decidable(i);
              return (
                <li key={id}>
                  <ReviewListItem
                    active={isActive}
                    indent={Boolean(parentOf(i))}
                    disabled={bulk && !can}
                    onClick={() => (bulk ? setChecked(checked.includes(id) ? checked.filter((x) => x !== id) : [...checked, id]) : setActiveId(id))}
                  >
                    {bulk && <Checkbox checked={checked.includes(id)} presentational />}
                    {leadingOf(i)}
                    <span className="min-w-0 flex-1 truncate text-body-sm text-text-primary">{labelOf(i)}</span>
                    <DecisionMark decision={can ? decisions[id]?.decision : 'reject'} />
                    {!bulk && <ChevronRight sx={{ fontSize: 18 }} className="shrink-0 text-icon" aria-hidden />}
                  </ReviewListItem>
                </li>
              );
            })}
          </ul>
        </aside>

        <section className="ds-scroll min-w-0 flex-1 overflow-y-auto p-5">
          {notice && <div className="mb-4">{notice}</div>}
          {bulk && checked.length === 0 ? (
            <div className="grid h-full place-items-center">
              <EmptyState icon={<PlaylistAddCheckOutlined />} title="Select Items" description="Select items on the left to make one decision for all of them." size="md" />
            </div>
          ) : (
            <div className="space-y-4">
              {bulk ? (
                <h3 className="text-h5 text-text-primary">
                  {checked.length} Item{checked.length === 1 ? '' : 's'} Selected
                </h3>
              ) : (
                active && (
                  <div className="flex items-start justify-between gap-3">
                    {renderSubject(active)}
                    <DecisionChip decision={decidable(active) ? saved?.decision : 'reject'} />
                  </div>
                )
              )}
              {!bulk && active && !decidable(active) ? (
                <InfoBanner description={settledNote ?? 'This item is settled by another decision.'} />
              ) : (
                <DecisionForm draft={draft} onChange={onDraft} people={people} locked={locked} options={options} />
              )}
              {!bulk && active && renderContext(active)}
            </div>
          )}
        </section>
      </div>
    </Drawer>
  );
}

/** One row of a review drawer's list: the item shown on the right is outlined, a child is indented under its parent. */
export function ReviewListItem({
  active,
  indent = false,
  disabled,
  onClick,
  children,
}: {
  active: boolean;
  /** One level in (true), or two (2): an entitlement under an account under its application. */
  indent?: boolean | 2;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      aria-current={active}
      disabled={disabled}
      onClick={onClick}
      className={[
        'flex w-full items-center border gap-2.5 rounded-md py-2 pr-2.5 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle disabled:opacity-50',
        indent === 2 ? 'pl-14' : indent ? 'pl-8' : 'pl-2.5',
        active ? 'border-brand' : 'border-transparent hover:bg-surface-hover',
      ].join(' ')}
    >
      {children}
    </button>
  );
}

/** A two-column fact list under the decision: what a reviewer needs to decide well. */
export function AccessContext({ rows }: { rows: { label: string; value: React.ReactNode; wide?: boolean }[] }) {
  return (
    <Card title="Access Context" icon={<Badge />}>
      <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
        {rows.map((r) => (
          <div key={r.label} className={r.wide ? 'col-span-2' : undefined}>
            <dt className="text-caption text-text-secondary">{r.label}</dt>
            <dd className="truncate text-body-sm text-text-primary">{r.value}</dd>
          </div>
        ))}
      </dl>
    </Card>
  );
}

// ---- extending the review period -------------------------------------------------

export interface ReviewExtension {
  days: number;
  justification: string;
  at: string;
}

const EXT_KEY = 'iga.review-extensions.v1';

function readExtensions(): Record<string, ReviewExtension> {
  try {
    return JSON.parse(window.localStorage.getItem(EXT_KEY) ?? '{}') as Record<string, ReviewExtension>;
  } catch {
    return {};
  }
}

/**
 * The reviewer's one extension of a campaign's review period. A cycle can be extended once, so it
 * is kept per campaign and survives a reload; the due date and days left read it.
 */
export function useReviewExtension(campaignId: string) {
  const [extension, setExtension] = React.useState<ReviewExtension | null>(null);
  React.useEffect(() => setExtension(readExtensions()[campaignId] ?? null), [campaignId]);
  const extend = (days: number, justification: string) => {
    const next: ReviewExtension = { days, justification: justification.trim(), at: new Date().toISOString() };
    try {
      window.localStorage.setItem(EXT_KEY, JSON.stringify({ ...readExtensions(), [campaignId]: next }));
    } catch {
      /* storage blocked: it lasts until the page is left */
    }
    setExtension(next);
  };
  return { extension, extraDays: extension?.days ?? 0, extend };
}

/** Extend Timeline: opens the modal, or explains why it cannot once the one extension is used. */
export function ExtendTimelineButton({
  extension,
  onExtend,
}: {
  extension: ReviewExtension | null;
  onExtend: (days: number, justification: string) => void;
}) {
  const [open, setOpen] = React.useState(false);
  return (
    <>
      <Tooltip title={extension ? `Already extended by ${extension.days} days on ${formatDate(extension.at)}. A cycle can be extended once.` : ''}>
        <span className="inline-flex">
          <Button variant="secondary" startIcon={<EventAvailableOutlined />} disabled={Boolean(extension)} onClick={() => setOpen(true)}>
            Extend Timeline
          </Button>
        </span>
      </Tooltip>
      {open && (
        <ExtendReviewModal
          onClose={() => setOpen(false)}
          onSave={(days, justification) => {
            onExtend(days, justification);
            setOpen(false);
          }}
        />
      )}
    </>
  );
}

/** How many days more, and why: both required, and it can be done once in the cycle. */
function ExtendReviewModal({ onClose, onSave }: { onClose: () => void; onSave: (days: number, justification: string) => void }) {
  const [days, setDays] = React.useState('');
  const [justification, setJustification] = React.useState('');
  const ready = days !== '' && justification.trim() !== '';
  return (
    <Modal
      open
      onClose={onClose}
      width={560}
      icon={<EventAvailableOutlined />}
      title="Extend Review Period"
      subtitle="More days for the reviewers. Decisions already made stay as they are."
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button disabled={!ready} onClick={() => ready && onSave(Number(days), justification)}>
            Save
          </Button>
        </>
      }
    >
      <>
        <InfoBanner description="The review period can be extended only once in this campaign cycle." />
        <Select
          label="Extension Period"
          required
          placeholder="Select days"
          value={days}
          onChange={setDays}
          options={[
            { value: '3', label: '3 days' },
            { value: '7', label: '7 days' },
            { value: '14', label: '14 days' },
          ]}
          hint="Days added to the campaign's review duration."
        />
        <div>
          <TextArea
            label="Justification"
            required
            rows={4}
            placeholder="Enter the reason e.g. Two reviewers are on leave until next week"
            value={justification}
            onChange={(e) => setJustification(e.target.value.slice(0, JUSTIFICATION_MAX))}
          />
        </div>
      </>
    </Modal>
  );
}
