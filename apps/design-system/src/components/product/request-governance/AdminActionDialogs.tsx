'use client';

import * as React from 'react';
import { Dialog, Input, Select } from '@ds/components';
import {
  GOVERNANCE_REVIEWERS,
  currentApproverOf,
  type GovernanceIdentity,
  type GovernanceRequest,
  type NudgeChannel,
} from '@/data/request-governance';

export function NudgeDialog({
  row,
  approver,
  approvers,
  open,
  onClose,
  onConfirm,
}: {
  row: GovernanceRequest | null;
  /** A specific approver to remind; defaults to the request's active approver. */
  approver?: GovernanceIdentity | null;
  /** Remind several at once — every approver a level is still waiting on. Overrides `approver`. */
  approvers?: GovernanceIdentity[];
  open: boolean;
  onClose: () => void;
  onConfirm: (channel: NudgeChannel) => void;
}) {
  const [channel, setChannel] = React.useState<NudgeChannel>('slack');
  React.useEffect(() => {
    if (open) setChannel('slack');
  }, [open]);
  const who = approver ?? (row ? currentApproverOf(row) : undefined);
  const many = approvers && approvers.length > 1;
  const names = approvers?.map((a) => a.name) ?? [];
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}` : names[0];
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title={many ? 'Notify Approvers' : 'Notify Approver'}
      confirmLabel={many ? 'Send Notifications' : 'Send Notification'}
      onConfirm={() => onConfirm(channel)}
    >
      <p>
        Sends a reminder to {list ?? who?.name ?? 'the active approver'} that {row?.reference} is waiting.
      </p>
      <div className="mt-4">
        <Select
          label="Channel"
          value={channel}
          onChange={(v) => setChannel(v as NudgeChannel)}
          options={[
            { value: 'slack', label: 'Slack' },
            { value: 'teams', label: 'Teams' },
            { value: 'email', label: 'Email' },
          ]}
        />
      </div>
    </Dialog>
  );
}

export function ReassignDialog({
  row,
  approvers,
  exclude = [],
  open,
  onClose,
  onConfirm,
}: {
  row: GovernanceRequest | null;
  /** The approvers whose pending decision can be handed on; defaults to the active approver. */
  approvers?: GovernanceIdentity[];
  /** Reviewers who cannot take it: everyone already on the level. */
  exclude?: string[];
  open: boolean;
  onClose: () => void;
  onConfirm: (reviewerId: string, reason: string, fromApproverId: string) => void;
}) {
  const fallback = row ? currentApproverOf(row) : undefined;
  const from = approvers?.length ? approvers : fallback ? [fallback] : [];
  const [fromId, setFromId] = React.useState(from[0]?.id ?? '');
  const options = GOVERNANCE_REVIEWERS.filter((r) => !from.some((f) => f.id === r.id) && !exclude.includes(r.id));
  const [reviewerId, setReviewerId] = React.useState(options[0]?.id ?? '');
  const [reason, setReason] = React.useState('');
  React.useEffect(() => {
    if (open) {
      setFromId(from[0]?.id ?? '');
      setReviewerId(options[0]?.id ?? '');
      setReason('');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const ready = reason.trim().length >= 8 && Boolean(reviewerId) && Boolean(fromId);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Reassign Approver"
      confirmLabel="Reassign"
      onConfirm={() => ready && onConfirm(reviewerId, reason, fromId)}
    >
      <p>Hands a pending decision to another reviewer. The reason is written to the audit trail.</p>
      <div className="mt-4 space-y-3">
        {from.length > 1 && (
          <Select
            label="Current Approver"
            value={fromId}
            onChange={setFromId}
            options={from.map((r) => ({ value: r.id, label: r.title ? `${r.name} · ${r.title}` : r.name }))}
          />
        )}
        <Select
          label="New Approver"
          value={reviewerId}
          onChange={setReviewerId}
          options={options.map((r) => ({
            value: r.id,
            label: r.title ? `${r.name} · ${r.title}` : r.name,
          }))}
        />
        <Input
          label="Justification"
          required
          multiline
          minRows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Describe why you are reassigning e.g. Approver is on leave until Monday"
        />
      </div>
    </Dialog>
  );
}

export function ForceApproveDialog({
  row,
  itemName,
  open,
  onClose,
  onConfirm,
}: {
  row: GovernanceRequest | null;
  /** The item whose remaining levels are approved; defaults to the request. */
  itemName?: string;
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState('');
  React.useEffect(() => {
    if (open) setReason('');
  }, [open]);
  const ready = reason.trim().length >= 12;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Force Approve"
      confirmLabel="Force Approve"
      onConfirm={() => ready && onConfirm(reason)}
    >
      <p>
        Approves every remaining level of {itemName ?? row?.resourceName} on {row?.reference} and sends it to
        provisioning. This is an administrator override: the reason is required and written to the audit trail.
      </p>
      <div className="mt-4">
        <Input
          label="Override Reason"
          required
          multiline
          minRows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Describe why it must move now e.g. New hire starts Monday and needs Workday"
          error={reason.length > 0 && !ready ? 'At least 12 characters' : undefined}
        />
      </div>
    </Dialog>
  );
}

export function EscalateDialog({
  row,
  levelName,
  open,
  onClose,
  onConfirm,
}: {
  row: GovernanceRequest | null;
  levelName: string;
  open: boolean;
  onClose: () => void;
  onConfirm: (note: string) => void;
}) {
  const [note, setNote] = React.useState('');
  React.useEffect(() => {
    if (open) setNote('');
  }, [open]);
  return (
    <Dialog open={open} onClose={onClose} title="Escalate Level" confirmLabel="Escalate" onConfirm={() => onConfirm(note)}>
      <p>
        Sends {levelName} on {row?.reference} to the approvers&apos; managers, with a reminder that the decision is
        waiting.
      </p>
      <div className="mt-4">
        <Input
          label="Note"
          multiline
          minRows={3}
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Add context for the managers e.g. Needed before the Friday payment run"
        />
      </div>
    </Dialog>
  );
}

export function CancelRequestDialog({
  row,
  open,
  onClose,
  onConfirm,
}: {
  row: GovernanceRequest | null;
  open: boolean;
  onClose: () => void;
  onConfirm: (reason: string) => void;
}) {
  const [reason, setReason] = React.useState('');
  React.useEffect(() => {
    if (open) setReason('');
  }, [open]);
  const ready = reason.trim().length >= 8;
  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Cancel Request"
      tone="danger"
      confirmLabel="Cancel Request"
      cancelLabel="Keep Request"
      onConfirm={() => ready && onConfirm(reason)}
    >
      <p>
        Withdraws {row?.reference} and every item on it. Items already provisioned keep their access; nothing else on
        the request is provisioned. The reason is written to the audit trail.
      </p>
      <div className="mt-4">
        <Input
          label="Reason"
          required
          multiline
          minRows={3}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Describe why it is canceled e.g. Requester moved to another team"
        />
      </div>
    </Dialog>
  );
}
