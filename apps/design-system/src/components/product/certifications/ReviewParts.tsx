'use client';

/**
 * The parts every access review shares, whoever the reviewer is: how a decision is marked in a
 * list, the decision form (Approve, Reject or Reassign, always with a justification), and the SoD
 * analysis beside it. One copy, so an entitlement owner and a manager decide in the same form.
 */
import * as React from 'react';
import CheckCircle from '@mui/icons-material/CheckCircle';
import Cancel from '@mui/icons-material/Cancel';
import GppGoodOutlined from '@mui/icons-material/GppGoodOutlined';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined';
import { InfoBanner, Radio, Select, StatusChip, TextArea, type StatusIntent } from '@ds/components';
import { listReviews } from '@/data/sod';
import type { OwnerDecision } from '@/data/entitlement-owner-review';

export const JUSTIFICATION_MAX = 5000;

export const DECISION_LABEL: Record<OwnerDecision, string> = {
  approve: 'Approved',
  reject: 'Rejected',
  reassign: 'Reassigned',
  delete: 'Deleted',
  link: 'Linked',
  ignore: 'Ignored',
};
export const DECISION_INTENT: Record<OwnerDecision, StatusIntent> = {
  approve: 'success',
  reject: 'danger',
  reassign: 'info',
  delete: 'danger',
  link: 'success',
  ignore: 'neutral',
};

/** An item's state in a review list: pending, or how it was decided. */
export function DecisionMark({ decision }: { decision?: OwnerDecision }) {
  if (decision === 'approve')
    return <CheckCircle sx={{ fontSize: 18 }} className="shrink-0 text-[var(--ds-color-status-success-fg)]" aria-label="Approved" />;
  if (decision === 'reject')
    return <Cancel sx={{ fontSize: 18 }} className="shrink-0 text-[var(--ds-color-status-danger-fg)]" aria-label="Rejected" />;
  if (decision === 'link')
    return <LinkOutlined sx={{ fontSize: 18 }} className="shrink-0 text-[var(--ds-color-status-success-fg)]" aria-label={DECISION_LABEL[decision]} />;
  if (decision === 'reassign')
    return <SwapHorizOutlined sx={{ fontSize: 18 }} className="shrink-0 text-[var(--ds-color-status-info-fg)]" aria-label={DECISION_LABEL[decision]} />;
  if (decision === 'delete' || decision === 'ignore')
    return <Cancel sx={{ fontSize: 18 }} className={`shrink-0 ${decision === 'delete' ? 'text-[var(--ds-color-status-danger-fg)]' : 'text-icon'}`} aria-label={DECISION_LABEL[decision]} />;
  return <HourglassEmptyOutlined sx={{ fontSize: 16 }} className="shrink-0 text-[var(--ds-color-status-warning-fg)]" aria-label="Pending" />;
}

/** The decision chip beside an item's name: how it was decided, or No Action yet. */
export function DecisionChip({ decision }: { decision?: OwnerDecision }) {
  return decision ? (
    <StatusChip intent={DECISION_INTENT[decision]} label={DECISION_LABEL[decision]} />
  ) : (
    <StatusChip intent="neutral" label="No Action" />
  );
}

export interface DecisionDraft {
  decision: OwnerDecision | '';
  justification: string;
  reassignTo: string;
}

export const EMPTY_DRAFT: DecisionDraft = { decision: '', justification: '', reassignTo: '' };

/** Decisions that hand the item to a person: reassign to a reviewer, or link to a user identity. */
const needsPerson = (d: OwnerDecision | '') => d === 'reassign' || d === 'link';

/** A draft is complete with a decision, a justification, and a person when the decision names one. */
export const draftComplete = (d: DecisionDraft) =>
  d.decision !== '' && d.justification.trim() !== '' && (!needsPerson(d.decision) || d.reassignTo !== '');

const OPTION_LABEL: Record<OwnerDecision, string> = {
  approve: 'Approve',
  reject: 'Reject',
  reassign: 'Reassign',
  delete: 'Delete',
  link: 'Link to User Identity',
  ignore: 'Ignore',
};

/** The access decisions, and the ones for an account linked to nobody. */
export const ACCESS_DECISIONS: OwnerDecision[] = ['approve', 'reject', 'reassign'];
export const ORPHAN_DECISIONS: OwnerDecision[] = ['delete', 'link', 'ignore'];

/** Approve, Reject or Reassign (or an orphan's Delete, Link or Ignore), with the justification every decision needs. */
export function DecisionForm({
  draft,
  onChange,
  people,
  locked = false,
  options = ACCESS_DECISIONS,
}: {
  draft: DecisionDraft;
  onChange: (next: DecisionDraft) => void;
  /** Who a decision can be reassigned or linked to. */
  people: { id: string; name: string }[];
  locked?: boolean;
  options?: OwnerDecision[];
}) {
  const set = (patch: Partial<DecisionDraft>) => onChange({ ...draft, ...patch });
  return (
    <div className="space-y-4 rounded-lg border border-border bg-subtle p-4">
      <fieldset disabled={locked}>
        <legend className="mb-2 text-body-sm-strong text-text-primary">
          Decision <span className="text-danger">*</span>
        </legend>
        <div className="flex flex-wrap items-center gap-5">
          {options.map((o) => (
            <Radio key={o} checked={draft.decision === o} onChange={() => set({ decision: o })} label={OPTION_LABEL[o]} disabled={locked} />
          ))}
        </div>
      </fieldset>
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
        <p className="mt-1 text-right text-caption tabular-nums text-text-tertiary">
          {draft.justification.length}/{JUSTIFICATION_MAX}
        </p>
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
}

/**
 * Whether keeping this access would leave the person in an SoD conflict. Read from the open SoD
 * violations, so a reviewer sees a real conflict rather than a placeholder.
 */
export function SodAnalysis({ identityName }: { identityName: string | null }) {
  const open = identityName ? listReviews().filter((r) => r.userName === identityName && r.status !== 'completed') : [];
  return (
    <div className="rounded-lg border border-border">
      <h4 className="flex items-center gap-2 border-b border-border-subtle px-4 py-3 text-body-sm-strong text-text-primary">
        <GppGoodOutlined sx={{ fontSize: 18 }} className="text-icon" aria-hidden />
        SoD Violations Analysis
      </h4>
      <div className="space-y-2 px-4 py-3 text-body-sm">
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
    </div>
  );
}
