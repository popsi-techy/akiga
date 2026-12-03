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
import { Card, DatePicker, InfoBanner, NoticeList, Radio, Select, StatusChip, TextAction, TextArea, Tooltip, type StatusIntent } from '@ds/components';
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

/** Decisions that hand the item to a person: reassign to a reviewer, or link to a user identity. */
const needsPerson = (d: OwnerDecision | '') => d === 'reassign' || d === 'link';

/** A draft is complete with a decision, a justification, and a person when the decision names one. */
export const draftComplete = (d: DecisionDraft) =>
  d.decision !== '' &&
  d.justification.trim() !== '' &&
  (!needsPerson(d.decision) || d.reassignTo !== '') &&
  (d.decision !== 'conditional' || Boolean(d.validUntil && d.validUntil >= tomorrow()));

const OPTION_LABEL: Record<OwnerDecision, string> = {
  approve: 'Approve',
  conditional: 'Conditional Approve',
  reject: 'Reject',
  reassign: 'Reassign',
  delete: 'Delete',
  link: 'Link to User Identity',
  ignore: 'Ignore',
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
}: {
  draft: DecisionDraft;
  onChange: (next: DecisionDraft) => void;
  /** Who a decision can be reassigned or linked to. */
  people: { id: string; name: string }[];
  locked?: boolean;
  options?: OwnerDecision[];
  /** A plain grey panel (no outline, no header), for a drawer pane. Off inside a drawer or modal whose body is already the frame. */
  framed?: boolean;
  /** What a conditional approval ends: the whole account (deprovisioned), or this access only. */
  subject?: 'account' | 'access';
  /** When the campaign ends (ISO). A conditional date before it may lapse before the decision is applied. */
  campaignEnd?: string;
  /** Context for the choice, shown under the decision options (e.g. the other paths that grant the access). */
  notice?: React.ReactNode;
}) {
  const set = (patch: Partial<DecisionDraft>) => onChange({ ...draft, ...patch });
  // The campaign's last day, local `YYYY-MM-DD`, marked in the Valid Until calendar; a date before it
  // is allowed (the campaign may be locked early) but flagged on the field.
  const campaignEndDay = campaignEnd ? localDay(campaignEnd) : '';
  const beforeCampaignEnd = Boolean(draft.validUntil && campaignEndDay && draft.validUntil < campaignEndDay);
  const form = (
    <div className={framed ? 'space-y-4 rounded-xl bg-subtle p-4' : 'space-y-5'}>
      {/* No browser fieldset padding: the legend lines up with the Justification label below. */}
      <fieldset disabled={locked} className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-2 p-0 text-body-sm-strong text-text-primary">
          Decision <span className="text-danger">*</span>
        </legend>
        <div className="flex flex-wrap items-center gap-5">
          {options.map((o) => (
            <Radio key={o} checked={draft.decision === o} onChange={() => set({ decision: o })} label={OPTION_LABEL[o]} disabled={locked} />
          ))}
        </div>
      </fieldset>
      {notice}
      {draft.decision === 'conditional' && (
        // The date first, then what it means: the warning names the day the access ends.
        <div className="space-y-3">
          <div>
            <p className="mb-1.5 text-body-sm-strong text-text-primary">
              Valid Until <span className="text-danger">*</span>
            </p>
            <DatePicker
              ariaLabel="Valid until"
              value={draft.validUntil ?? ''}
              min={tomorrow()}
              disabled={locked}
              marker={campaignEndDay ? { date: campaignEndDay, label: `Campaign ends ${formatDate(campaignEnd!)}`, muteBefore: true } : undefined}
              onChange={(v) => set({ validUntil: v })}
            />
          </div>
          {draft.validUntil && (
            <InfoBanner
              tone="warning"
              layout="stacked"
              title={subject === 'account' ? 'This Account Will Be Removed on the Selected Date' : 'This Access Will Be Removed on the Selected Date'}
              description={
                subject === 'account'
                  ? `The account keeps its access until ${formatDate(`${draft.validUntil}T23:59:00`)}. After that, all access assigned to the account is removed and the account is deprovisioned from the application.`
                  : `The account keeps this access until ${formatDate(`${draft.validUntil}T23:59:00`)}. After that, the access is removed from the account.`
              }
              // One note for the date: what it does, and, when it falls before the campaign ends, the catch.
              details={
                beforeCampaignEnd ? (
                  <>
                    <span className="font-emphasis">This is before the campaign ends on {formatDate(campaignEnd!)}.</span> Decisions take effect
                    only once the campaign is locked. For this decision to apply by {formatDate(`${draft.validUntil}T23:59:00`)}, ask the campaign
                    owner to lock the campaign early.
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
          required
          rows={3}
          disabled={locked}
          placeholder="Enter the reason e.g. Moved to the sales team and no longer needs this access"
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
            options={people.map((p) => ({ value: p.id, label: p.name }))}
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

/**
 * How the reviewed access is held, in one note above the decision. Always visible: the path under
 * review and until when ("Assigned Through Direct Assignment · Valid Until Dec 31, 2026"). Below a
 * rule and closed by default: the other paths that also grant it, with a count summary.
 */
export function GrantNotice({ paths }: { paths: GrantPath[] }) {
  const reviewed = reviewedPath(paths);
  if (!reviewed) return null;
  const others = paths.filter((p) => p !== reviewed);
  const live = others.filter((p) => !p.ended);
  const ended = others.length - live.length;
  const until = pathUntil;
  const daysLeft = reviewed.validUntil ? Math.ceil((Date.parse(reviewed.validUntil) - Date.now()) / 86400000) : null;
  // The path under review, laid out like the other paths' rows: source (with its type) on the
  // left, until when on the right.
  const lead = (
    <div className="flex items-center justify-between gap-3 text-body-sm">
      <span className="flex min-w-0 items-center gap-2">
        {reviewed.kind !== 'direct' && (
          <span className="inline-flex shrink-0 text-icon">{reviewed.kind === 'technical-role' ? infoIcon.technicalRole : infoIcon.businessRole}</span>
        )}
        <span className="min-w-0 truncate font-emphasis text-text-primary">{reviewed.kind === 'direct' ? 'Direct Assignment' : reviewed.sourceName}</span>
        {reviewed.kind !== 'direct' && <StatusChip dot={false} intent="neutral" label={GRANT_KIND_LABEL[reviewed.kind]} />}
        <StatusChip dot={false} intent="info" label="You Are Reviewing This" />
      </span>
      <span className="shrink-0 text-caption text-text-secondary">
        {reviewed.validUntil ? `Valid Until ${until(reviewed)}` : 'No End Date'}
        {daysLeft != null && daysLeft >= 0 && <span className="text-text-tertiary"> · {daysLeft} days left</span>}
      </span>
    </div>
  );
  // Closed by default: one line that says how many other paths, opened when the decision turns on it.
  const summary = (
    <span className="flex items-center gap-1.5">
      {live.length > 0 && <StatusChip intent="success" label={`${live.length} Active`} />}
      {ended > 0 && <StatusChip intent="neutral" label={`${ended} Ended`} />}
    </span>
  );
  return (
    <NoticeList
      tone="neutral"
      collapsible
      lead={lead}
      leadTitle="Assignment Methods"
      summary={summary}
      title={`Other Assignment Methods Granting This Access (${others.length})`}
      items={others.map((p) => ({
        id: `${p.kind}:${p.sourceId}`,
        label: p.sourceName,
        icon: p.kind === 'technical-role' ? infoIcon.technicalRole : p.kind === 'business-role' ? infoIcon.businessRole : undefined,
        tag: GRANT_KIND_LABEL[p.kind],
        muted: p.ended,
        meta: p.ended ? `Ended ${until(p)}` : p.validUntil ? `Valid Until ${until(p)}` : 'No End Date',
      }))}
    />
  );
}

/**
 * What Reject will actually do, shown under the decision once Reject is chosen: remove the direct
 * assignment only while another path still grants the access, or remove the access when the others
 * have ended. Nothing to say without a direct assignment and other paths.
 */
export function RejectEffect({ paths }: { paths: GrantPath[] }) {
  const others = paths.filter((p) => p.kind !== 'direct');
  if (!others.length || !paths.some((p) => p.kind === 'direct' && !p.ended)) return null;
  const live = others.filter((p) => !p.ended);
  return live.length ? (
    <InfoBanner
      description={`Rejecting removes the direct assignment only. The access stays through ${live.map((p) => (p.validUntil ? `${p.sourceName} until ${pathUntil(p)}` : p.sourceName)).join(' and ')}.`}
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
    <Card title="SoD Violations Analysis" icon={<GppGood />}>
      <div className="space-y-2 text-body-sm">
        {open.length ? (
          <>
            <InfoBanner tone="danger" description="This user identity has an open SoD violation. Check it before approving more access." />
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
          <InfoBanner tone="success" description="No open SoD violations for this user identity. This access can be approved without a conflict." />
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
