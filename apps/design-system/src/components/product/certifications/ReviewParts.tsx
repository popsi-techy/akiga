'use client';

/**
 * The parts every access review shares, whoever the reviewer is: how a decision is marked in a
 * list, the decision form (Approve, Reject or Reassign, always with a justification), and the SoD
 * analysis beside it. One copy, so an entitlement owner and a manager decide in the same form.
 */
import * as React from 'react';
import AltRouteOutlined from '@mui/icons-material/AltRouteOutlined';
import CalendarTodayOutlined from '@mui/icons-material/CalendarTodayOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import DoNotDisturbOn from '@mui/icons-material/DoNotDisturbOnOutlined';
import HighlightOff from '@mui/icons-material/HighlightOff';
import PendingOutlined from '@mui/icons-material/PendingOutlined';
import Sync from '@mui/icons-material/Sync';
import GppGood from '@mui/icons-material/GppGood';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ExpandMore from '@mui/icons-material/ExpandMore';
import CalendarMonthOutlined from '@mui/icons-material/CalendarMonthOutlined';
import EventBusyOutlined from '@mui/icons-material/EventBusyOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import { Avatar, Button, Card, CardLink, DatePicker, InfoBanner, Modal, Radio, Select, StatusChip, TextAction, TextArea, Tooltip, type StatusIntent } from '@ds/components';
import { getSystemSettings } from '@/data/system-settings';
import { formatDate } from '@/lib/datetime';
import { listReviews } from '@/data/sod';
import type { GrantKind, GrantPath } from '@/data/access-grants';
import { infoIcon } from '@/components/product/directory/infoIcons';
import type { OwnerDecision } from '@/data/entitlement-owner-review';

export const JUSTIFICATION_MAX = 5000;

export const DECISION_LABEL: Record<OwnerDecision, string> = {
  approve: 'Approved',
  conditional: 'Conditionally Approved',
  reject: 'Rejected',
  reassign: 'Reassigned',
  delete: 'Deleted',
  link: 'Linked',
  ignore: 'Ignored',
};
export const DECISION_INTENT: Record<OwnerDecision, StatusIntent> = {
  approve: 'success',
  conditional: 'caution',
  reject: 'danger',
  reassign: 'info',
  delete: 'danger',
  link: 'success',
  ignore: 'neutral',
};

/** One icon per decision, outlined, in its decision's colour. Pending is the dotted circle. */
const DECISION_ICON: Record<OwnerDecision, typeof CheckCircleOutline> = {
  approve: CheckCircleOutline,
  conditional: CalendarTodayOutlined,
  reject: HighlightOff,
  reassign: Sync,
  delete: HighlightOff,
  link: LinkOutlined,
  ignore: DoNotDisturbOn,
};

/** An item's state in a review list: pending, or how it was decided. */
export function DecisionMark({ decision }: { decision?: OwnerDecision }) {
  const Icon = decision ? DECISION_ICON[decision] : PendingOutlined;
  const intent = decision ? DECISION_INTENT[decision] : 'warning';
  // Inline colour: a class built from the intent would never reach Tailwind's scan.
  const color = intent === 'neutral' ? 'var(--ds-color-icon-default)' : `var(--ds-color-status-${intent}-fill)`;
  return <Icon sx={{ fontSize: 18, color }} className="shrink-0" aria-label={decision ? DECISION_LABEL[decision] : 'Pending'} />;
}

/** The decision chip beside an item's name: how it was decided, or Pending until it is. */
export function DecisionChip({ decision }: { decision?: OwnerDecision }) {
  return decision ? (
    <StatusChip dot={false} intent={DECISION_INTENT[decision]} label={DECISION_LABEL[decision]} />
  ) : (
    <StatusChip dot={false} intent="warning" label="Pending" />
  );
}

export interface DecisionDraft {
  decision: OwnerDecision | '';
  justification: string;
  reassignTo: string;
  /** Conditional approve: the day the access ends, `YYYY-MM-DD`. */
  validUntil?: string;
  /** Conditional approve: the time on that day the access ends, 24-hour `HH:MM`, in the organization's timezone. Empty means 23:59. */
  validUntilTime?: string;
  /** Conditional approve with no end date. */
  validUntilPermanent?: boolean;
}

export const EMPTY_DRAFT: DecisionDraft = { decision: '', justification: '', reassignTo: '', validUntil: '' };

/** An ISO timestamp as the local calendar day, `YYYY-MM-DD`. */
const localDay = (isoTime: string) => {
  const d = new Date(isoTime);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

/** Tomorrow, `YYYY-MM-DD`: the earliest a conditional approval can end. */
const tomorrow = () => {
  const d = new Date(Date.now() + 86400000);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

const END_OF_DAY = '23:59';

/** The UTC offset of `zone` at `instant`, in minutes (east is positive). */
const zoneOffset = (instant: number, zone: string) => {
  const p = Object.fromEntries(
    new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
      .formatToParts(new Date(instant))
      .map((x) => [x.type, x.value]),
  );
  return (Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute) - Math.floor(instant / 60000) * 60000) / 60000;
};

/** A wall-clock day and time in `zone` as an instant. */
const zonedInstant = (day: string, time: string, zone: string) => {
  const [y, m, d] = day.split('-').map(Number);
  const [h, min] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, h, min);
  return guess - zoneOffset(guess - zoneOffset(guess, zone) * 60000, zone) * 60000;
};

const offsetLabel = (minutes: number) => {
  const sign = minutes < 0 ? '\u2212' : '+';
  const a = Math.abs(minutes);
  return `UTC${sign}${Math.floor(a / 60)}${a % 60 ? `:${String(a % 60).padStart(2, '0')}` : ''}`;
};

/** An instant as "Dec 24, 2026, 11:59 PM" in `zone`, then its offset ("UTC−5") unless `withOffset` is off. */
const zonedLabel = (instant: number, zone: string, withOffset = true) => {
  const text = new Intl.DateTimeFormat('en-US', { timeZone: zone, month: 'short', day: 'numeric', year: 'numeric', hour: 'numeric', minute: '2-digit' }).format(new Date(instant));
  return withOffset ? `${text} (${offsetLabel(zoneOffset(instant, zone))})` : text;
};

/**
 * The timezone note in the Valid Until dropdown: the organization's zone, and the same moment on
 * the reviewer's device when the two differ, so a reviewer abroad does not end access a day early.
 */
export function validUntilNote(day: string, time: string) {
  const zone = getSystemSettings().locale.timezoneId || 'UTC';
  const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const at = day ? zonedInstant(day, time || END_OF_DAY, zone) : Date.now();
  const deviceOffset = -new Date(at).getTimezoneOffset();
  const differs = zoneOffset(at, zone) !== deviceOffset;
  // The zone's long name ("India Standard Time") reads better than its ID; the ID is the fallback.
  const zoneName =
    new Intl.DateTimeFormat('en-US', { timeZone: zone, timeZoneName: 'long' }).formatToParts(new Date(at)).find((p) => p.type === 'timeZoneName')?.value ?? zone;
  return (
    <>
      <p className="m-0 flex items-center gap-1.5">
        <PublicOutlined sx={{ fontSize: 14 }} className="shrink-0 text-icon-subtle" aria-hidden />
        {zoneName} ({offsetLabel(zoneOffset(at, zone))})
      </p>
      {day && differs ? (
        <p className="m-0 mt-1 pl-5">
          {zonedLabel(at, device, false)} on your device ({offsetLabel(deviceOffset)})
        </p>
      ) : null}
    </>
  );
}

/** Decisions that hand the item to a person: reassign to a reviewer, or link to a user identity. */
const needsPerson = (d: OwnerDecision | '') => d === 'reassign' || d === 'link';

/** A draft is complete with a decision, a justification, and a person when the decision names one. */
export const draftComplete = (d: DecisionDraft) =>
  d.decision !== '' &&
  d.justification.trim() !== '' &&
  (!needsPerson(d.decision) || d.reassignTo !== '') &&
  (d.decision !== 'conditional' || Boolean(d.validUntilPermanent) || Boolean(d.validUntil && d.validUntil >= tomorrow()));

const OPTION_LABEL: Record<OwnerDecision, string> = {
  approve: 'Approve',
  conditional: 'Conditional Approve',
  reject: 'Reject',
  reassign: 'Reassign',
  delete: 'Delete',
  link: 'Link to User Identity',
  ignore: 'Ignore',
};

/** An example reason that fits the decision being made. */
const REASON_EXAMPLE: Partial<Record<OwnerDecision, string>> = {
  approve: 'Needed for daily work on the platform team',
  conditional: 'Needed until the data migration ends',
  reject: 'Moved to the sales team and no longer needs this access',
  reassign: 'The application owner knows this access better',
};

/** The access decisions, and the ones for an account linked to nobody. */
export const ACCESS_DECISIONS: OwnerDecision[] = ['approve', 'reject', 'reassign'];
export const ORPHAN_DECISIONS: OwnerDecision[] = ['delete', 'link', 'ignore'];
/** The access decisions when the campaign allows conditional approval. */
export const CONDITIONAL_DECISIONS: OwnerDecision[] = ['approve', 'conditional', 'reject', 'reassign'];

/** Approve, Reject or Reassign (or an orphan's Delete, Link or Ignore), with the justification every decision needs. */
export function DecisionForm({
  draft,
  onChange,
  people,
  locked = false,
  options = ACCESS_DECISIONS,
  framed = true,
  subject = 'access',
  campaignEnd,
  notice,
  disabledOptions = [],
  justificationRequired = true,
}: {
  draft: DecisionDraft;
  onChange: (next: DecisionDraft) => void;
  /** Who a decision can be reassigned or linked to. */
  people: { id: string; name: string; email?: string }[];
  locked?: boolean;
  /** Empty when the decision is already chosen outside the form, e.g. by a button on a row. */
  options?: OwnerDecision[];
  /** A plain grey panel (no outline, no header), for a drawer pane. Off inside a drawer or modal whose body is already the frame. */
  framed?: boolean;
  /** What a conditional approval ends: the whole account (deprovisioned), one access on it, or a role, a license or several items. */
  subject?: 'account' | 'access' | 'grant';
  /** When the campaign ends (ISO). A conditional date before it may lapse before the decision is applied. */
  campaignEnd?: string;
  /** Context for the choice, shown under the decision options (e.g. the other paths that grant the access). */
  notice?: React.ReactNode;
  /** Options shown but not selectable here, e.g. Reject on access that only a role grants. */
  disabledOptions?: OwnerDecision[];
  /** Off where only a rejection must say why. @default true */
  justificationRequired?: boolean;
}) {
  const set = (patch: Partial<DecisionDraft>) => onChange({ ...draft, ...patch });
  // The campaign's last day, local `YYYY-MM-DD`, marked in the Valid Until calendar; a date before it
  // is allowed (the campaign may be locked early) but flagged on the field.
  const campaignEndDay = campaignEnd ? localDay(campaignEnd) : '';
  const beforeCampaignEnd = Boolean(draft.validUntil && campaignEndDay && draft.validUntil < campaignEndDay);
  const endTime = draft.validUntilTime || END_OF_DAY;
  // The end as words for the warning: the organization's wall clock, with its zone named.
  const zone = getSystemSettings().locale.timezoneId || 'UTC';
  const endsAt = draft.validUntil ? zonedLabel(zonedInstant(draft.validUntil, endTime, zone), zone) : '';
  const form = (
    <div className={framed ? 'space-y-4 rounded-xl bg-subtle p-4' : 'space-y-5'}>
      {/* No browser fieldset padding: the legend lines up with the Justification label below. */}
      {options.length > 0 && (
      <fieldset disabled={locked} className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-2 p-0 text-body-sm-strong text-text-primary">
          Decision <span className="text-danger">*</span>
        </legend>
        <div className="flex flex-wrap items-center gap-5">
          {options.map((o) => (
            <Radio
              key={o}
              checked={draft.decision === o}
              onChange={() => set({ decision: o })}
              label={OPTION_LABEL[o]}
              disabled={locked || disabledOptions.includes(o)}
            />
          ))}
        </div>
      </fieldset>
      )}
      {notice}
      {draft.decision === 'conditional' && (
        // The date first, then what it means: the warning names the day the access ends.
        <div className="space-y-3">
          <div>
            <DatePicker
              label="Valid Until"
              required
              value={draft.validUntil ?? ''}
              time={endTime}
              allowPermanent
              permanent={Boolean(draft.validUntilPermanent)}
              timeNote={validUntilNote}
              min={tomorrow()}
              disabled={locked}
              marker={campaignEndDay ? { date: campaignEndDay, label: `Campaign ends ${formatDate(campaignEnd!)}`, muteBefore: true } : undefined}
              onChange={(v, t, permanent) => set({ validUntil: v, validUntilTime: t, validUntilPermanent: permanent })}
            />
          </div>
          {draft.validUntil && (
            <InfoBanner
              tone="warning"
              layout="stacked"
              title={subject === 'account' ? 'This Account Will Be Removed on the Selected Date' : 'This Access Will Be Removed on the Selected Date'}
              description={
                subject === 'account'
                  ? `The account keeps its access until ${endsAt}. After that, all access assigned to the account is removed and the account is deprovisioned from the application.`
                  : subject === 'grant'
                    ? `The user identity keeps this access until ${endsAt}. After that, it is removed.`
                    : `The account keeps this access until ${endsAt}. After that, the access is removed from the account.`
              }
              // One note for the date: what it does, and, when it falls before the campaign ends, the catch.
              details={
                beforeCampaignEnd ? (
                  <>
                    <span className="font-emphasis">This is before the campaign ends on {formatDate(campaignEnd!)}.</span> Decisions take effect
                    only once you lock the certification, so lock it by {endsAt} for this date to apply.
                  </>
                ) : undefined
              }
            />
          )}
        </div>
      )}
      <div>
        <TextArea
          label="Justification"
          required={justificationRequired}
          rows={3}
          disabled={locked}
          placeholder={`Enter the reason e.g. ${REASON_EXAMPLE[draft.decision || 'reject'] ?? REASON_EXAMPLE.reject}`}
          value={draft.justification}
          onChange={(e) => set({ justification: e.target.value.slice(0, JUSTIFICATION_MAX) })}
        />
      </div>
      {needsPerson(draft.decision) && (
        <div className="max-w-sm">
          <Select
            label={draft.decision === 'link' ? 'Link To' : 'Reassign To'}
            required
            searchable
            disabled={locked}
            placeholder="Select user identity"
            options={people.map((p) => ({ value: p.id, label: p.name, description: p.email, icon: <Avatar name={p.name} size="sm" kind="person" /> }))}
            value={draft.reassignTo}
            onChange={(v) => set({ reassignTo: v })}
          />
        </div>
      )}
    </div>
  );
  return form;
}

const GRANT_KIND_LABEL: Record<GrantKind, string> = {
  direct: 'Direct',
  'technical-role': 'Technical Role',
  'business-role': 'Business Role',
};

const pathUntil = (p: GrantPath) => (p.validUntil ? formatDate(p.validUntil) : '');

/** The path under review: the direct assignment when there is one, else the first live role. */
export const reviewedPath = (paths: GrantPath[]): GrantPath | undefined =>
  paths.find((p) => p.kind === 'direct') ?? paths.find((p) => !p.ended) ?? paths[0];

const pathName = (p: GrantPath) => (p.kind === 'direct' ? 'Direct Assignment' : p.sourceName);
/**
 * Effective Access: until when the account keeps this access, in one line above the decision, and
 * the assignment methods behind it, collapsed. Effective access lasts as long as its longest live
 * method. It states the
 * access as it is; what a decision changes is said under the decision (RejectEffect).
 */
export function GrantNotice({
  paths,
  defaultOpen = false,
  action,
}: {
  paths: GrantPath[];
  defaultOpen?: boolean;
  /** Shown at the end of a method's row, e.g. a way to the role's own review. */
  action?: (path: GrantPath) => React.ReactNode;
}) {
  const [open, setOpen] = React.useState(defaultOpen);
  const [allOpen, setAllOpen] = React.useState(false);
  const bodyId = React.useId();
  const reviewed = reviewedPath(paths);
  if (!reviewed) return null;
  const keep = paths.filter((p) => !p.ended);
  const permanent = keep.some((p) => !p.validUntil);
  const until = permanent ? undefined : keep.reduce<string | undefined>((max, p) => (!max || p.validUntil! > max ? p.validUntil : max), undefined);
  const ends = keep.length === 0;

  const title = `Effective Access: ${ends ? 'Ended' : permanent ? 'Permanent' : `Until ${formatDate(until!)}`}`;
  const longest = keep.find((p) => (permanent ? !p.validUntil : p.validUntil === until));
  const detail = !longest
    ? 'Every assignment method for this access has ended.'
    : `Based on ${pathName(longest)}${longest.kind === 'direct' ? '' : ` (${GRANT_KIND_LABEL[longest.kind]})`}${
        keep.length === 1 ? '' : permanent ? ', which has no end date' : ', the last method to end'
      }`;
  const tone = ends ? 'warning' : 'success';
  const order = sortPaths(paths);
  // With an action each method is a way to its own review, so none is held back.
  const shown = action ? order : order.slice(0, VISIBLE_METHODS);

  return (
    <aside role="note" aria-label="Effective Access" className="rounded-lg border border-border bg-surface">
      <div className="flex items-start gap-3 p-3">
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-md ${
            tone === 'warning'
              ? 'bg-[var(--ds-color-status-warning-subtle)] text-[var(--ds-color-status-warning-fg)]'
              : 'bg-[var(--ds-color-status-success-subtle)] text-[var(--ds-color-status-success-fg)]'
          }`}
        >
          {ends ? <EventBusyOutlined sx={{ fontSize: 20 }} aria-hidden /> : <CalendarMonthOutlined sx={{ fontSize: 20 }} aria-hidden />}
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-body-sm-strong text-text-primary">{title}</p>
          <p className="mt-0.5 text-caption text-text-secondary">{detail}</p>
        </div>
        <TextAction
          expanded={open}
          controls={bodyId}
          onClick={() => setOpen((o) => !o)}
          iconPosition="end"
          icon={<ExpandMore className={`transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />}
        >
          Assignment Methods ({paths.length})
        </TextAction>
      </div>
      {open && (
        <div id={bodyId} className="rounded-b-lg border-t border-border bg-subtle p-3">
          <AssignmentMethodList paths={shown} action={action} />
          {order.length > shown.length && (
            <div className="mt-2.5 flex justify-center">
              <CardLink label="Assignment Methods" count={order.length} onClick={() => setAllOpen(true)} />
            </div>
          )}
        </div>
      )}
      <Modal
        open={allOpen}
        onClose={() => setAllOpen(false)}
        icon={<CalendarMonthOutlined />}
        title={`Assignment Methods (${order.length})`}
        subtitle={title}
        width={560}
        footer={
          <Button variant="secondary" onClick={() => setAllOpen(false)}>
            Close
          </Button>
        }
      >
        <AssignmentMethodList paths={order} />
      </Modal>
    </aside>
  );
}

/** How many assignment methods the notice lists before Show All. */
const VISIBLE_METHODS = 2;

/**
 * Assignment methods, latest end first: a permanent one, then live ones by their end date
 * descending, then the ended ones — so the method keeping the access longest leads.
 */
export function sortPaths(paths: GrantPath[]): GrantPath[] {
  const end = (p: GrantPath) => (p.validUntil ? Date.parse(p.validUntil) : Number.POSITIVE_INFINITY);
  return [...paths].sort((a, b) => Number(a.ended) - Number(b.ended) || end(b) - end(a));
}

/** One row per assignment method: its icon, name, kind and how long it grants the access. */
export function AssignmentMethodList({ paths, action }: { paths: GrantPath[]; action?: (path: GrantPath) => React.ReactNode }) {
  return (
    <ul className="space-y-2">
      {paths.map((p) => (
        <li key={`${p.kind}:${p.sourceId}`} className="flex items-center justify-between gap-3 rounded-md border border-border-subtle bg-surface px-3 py-2.5">
          <span className="flex min-w-0 items-center gap-2">
            <span className="inline-flex shrink-0 text-icon" aria-hidden>
              {p.kind === 'direct' ? infoIcon.account : p.kind === 'technical-role' ? infoIcon.technicalRole : infoIcon.businessRole}
            </span>
            <span className={`truncate text-body-sm ${p.ended ? 'text-text-secondary' : 'text-text-primary'}`}>{pathName(p)}</span>
            {p.kind !== 'direct' && <StatusChip dot={false} intent="neutral" label={GRANT_KIND_LABEL[p.kind]} />}
          </span>
          <span className="flex shrink-0 items-center gap-3 text-caption text-text-secondary">
            {p.ended ? `Ended ${pathUntil(p)}` : p.validUntil ? `Access Until ${pathUntil(p)}` : 'Permanent Access'}
            {action?.(p)}
          </span>
        </li>
      ))}
    </ul>
  );
}

/**
 * What Reject will actually do, shown under the decision once Reject is chosen: remove the direct
 * assignment only while another path still grants the access, or remove the access when the others
 * have ended. Nothing to say without a direct assignment and other paths.
 */
export function RejectEffect({ paths, action }: { paths: GrantPath[]; action?: React.ReactNode }) {
  const others = paths.filter((p) => p.kind !== 'direct');
  if (!others.length || !paths.some((p) => p.kind === 'direct' && !p.ended)) return null;
  const live = others.filter((p) => !p.ended);
  const longest = live.find((p) => !p.validUntil) ?? [...live].sort((a, b) => b.validUntil!.localeCompare(a.validUntil!))[0];
  return longest ? (
    <InfoBanner
      tone="warning"
      layout="stacked"
      title={`Access Will Continue Through ${longest.sourceName}`}
      description={`${longest.sourceName} (${GRANT_KIND_LABEL[longest.kind]}) still grants this entitlement, so rejecting removes only the direct assignment and nothing is deprovisioned.`}
      action={action}
      details={
        <>
          <span className="font-emphasis">Effective Access:</span> {longest.validUntil ? `Until ${pathUntil(longest)}` : 'Permanent'}
        </>
      }
    />
  ) : (
    <InfoBanner
      tone="warning"
      description={`${others.length === 1 ? 'The other assignment method has' : 'The other assignment methods have'} ended, so rejecting removes this access.`}
    />
  );
}

/**
 * Whether keeping this access would leave the person in an SoD conflict. Read from the open SoD
 * violations, so a reviewer sees a real conflict rather than a placeholder.
 */
export function SodAnalysis({ identityName }: { identityName: string | null }) {
  const open = identityName ? listReviews().filter((r) => r.userName === identityName && r.status !== 'completed') : [];
  return (
    <Card title="SoD Policy Violations Analysis" icon={<GppGood />}>
      <div className="space-y-2 text-body-sm">
        {open.length ? (
          <>
            <InfoBanner tone="danger" description="This user identity has an open SoD policy violation. Check it before approving more access." />
            <ul className="space-y-2">
              {open.map((r) => (
                <li key={r.id} className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate text-text-primary">{r.policyNames.join(', ')}</span>
                  <StatusChip intent="danger" label="Open Violation" />
                </li>
              ))}
            </ul>
          </>
        ) : identityName ? (
          <InfoBanner tone="success" description="No open SoD policy violations for this user identity. This access can be approved without a conflict." />
        ) : (
          <span className="text-text-secondary">The account is not linked to a user identity, so there is no SoD analysis.</span>
        )}
      </div>
    </Card>
  );
}

/**
 * Review Accounts / View Accounts (named for what it opens) in a review table's Actions column: a link-blue text action with a
 * chevron, not a bordered button, so a column of them reads as a way in rather than a wall of
 * buttons. Disabled, it is grey text with the reason on hover.
 */
export function ReviewItemsLink({
  what,
  locked,
  onClick,
  disabled = false,
  disabledReason,
}: {
  /** What it opens, plural: "Access", "Accounts", "Entitlements", "Members". */
  what: string;
  locked: boolean;
  onClick: () => void;
  disabled?: boolean;
  disabledReason?: string;
}) {
  const label = `${locked ? 'View' : 'Review'} ${what}`;
  if (disabled)
    return (
      <Tooltip title={disabledReason ?? ''}>
        <span className="inline-flex cursor-default items-center gap-1 text-body-sm-medium text-text-disabled" aria-disabled="true">
          {label}
          <ChevronRight sx={{ fontSize: 16 }} aria-hidden />
        </span>
      </Tooltip>
    );
  return (
    <TextAction icon={<ChevronRight />} iconPosition="end" onClick={onClick}>
      {label}
    </TextAction>
  );
}
