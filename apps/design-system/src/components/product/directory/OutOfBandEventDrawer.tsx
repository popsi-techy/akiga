'use client';

/**
 * Approval for Out-of-Band Changes: the Manage setup of the Out-of-Band Change Approval card on Manage
 * Connections (prototype: OutOfBandTest), also opened from the Out-of-Band Changes list.
 *
 * Detection always runs on each fetch sync. This drawer only says, per change type, whether a
 * change found is held for review or approved automatically. One table, a row per change type:
 *
 *   Change            the type and what counts as one
 *   Connection        whether the fetch connection that finds it is enabled (its name on hover)
 *   Needs Detection   a switch; off means the change is accepted automatically
 *   Attributes        attribute changes only: All, or the attributes watched
 *
 * A Reviewers tab beside it holds one set of reviewers for every change type. Select rows to Require Review or
 * Auto-Approve several at once.
 *
 * Saving sets the policy to Manage. Pending changes of types that no longer require review are
 * approved on save, and the drawer says how many before it happens.
 */
import * as React from 'react';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import { Button, Drawer, InfoBanner, SegmentedControl, useToast } from '@ds/components';
import { OutOfBandReviewTable } from '@/components/product/out-of-band/OutOfBandReviewTable';
import { ReviewerFields, reviewerCount } from '@/components/product/out-of-band/ReviewerFields';
import { listConnectionEvents, type EventKind } from '@/data/connection-events';
import {
  OOB_CHANGE_TYPES,
  getOobSettings,
  mappedWatchableAttributes,
  oobApprovalPolicy,
  oobPendingToAutoApprove,
  oobReviewers,
  saveOobApproval,
  type OobReviewRules,
} from '@/data/out-of-band';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function draftOf(applicationId: string): OobReviewRules {
  const s = getOobSettings(applicationId);
  return { detect: s.detection.detect, watch: s.detection.watch, watchedAttributes: s.detection.watchedAttributes, reviewers: oobReviewers(s) };
}

/** One line for the Inbound card: how many change types are held for review. */
export function oobApprovalSummary(applicationId: string): string {
  const s = getOobSettings(applicationId);
  if (oobApprovalPolicy(s) === 'auto') return 'Every change is accepted automatically.';
  const reviewed = OOB_CHANGE_TYPES.filter((t) => s.detection.detect[t.id]).length;
  if (reviewed === OOB_CHANGE_TYPES.length) return 'Every kind of change becomes a review task.';
  return reviewed === 0
    ? 'None selected yet, so every change is accepted automatically.'
    : `${reviewed} of ${OOB_CHANGE_TYPES.length} kinds of change become review tasks; the rest are accepted automatically.`;
}

export function OutOfBandEventDrawer({
  open,
  applicationId,
  applicationName,
  onClose,
  onSaved,
}: {
  open: boolean;
  applicationId: string;
  applicationName: string;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const [draft, setDraft] = React.useState<OobReviewRules>(() => draftOf(applicationId));
  const [saved, setSaved] = React.useState<OobReviewRules>(draft);
  // Saving from Approve All switches the policy, so it counts as a change on its own.
  const [wasAuto, setWasAuto] = React.useState(false);
  const [tab, setTab] = React.useState<'rules' | 'reviewers'>('rules');

  React.useEffect(() => {
    if (!open) return;
    const d = draftOf(applicationId);
    setDraft(d);
    setSaved(d);
    setTab('rules');
    setWasAuto(oobApprovalPolicy(getOobSettings(applicationId)) === 'auto');
  }, [open, applicationId]);

  const attributes = React.useMemo(() => (open ? mappedWatchableAttributes(applicationId) : []), [open, applicationId]);

  // Each change type is found only by its fetch's syncs, so say whether that sync runs.
  const syncState = React.useMemo(() => {
    const events = open ? listConnectionEvents(applicationId) : [];
    return (kind: EventKind) => {
      const of = events.filter((e) => e.kind === kind);
      return of.length === 0 ? 'none' : of.some((e) => e.enabled) ? 'on' : 'off';
    };
  }, [open, applicationId]);

  const dirty = wasAuto || !same(draft, saved);
  const toApprove = open ? oobPendingToAutoApprove(applicationId, { policy: 'manage', detect: draft.detect }).length : 0;

  const save = () => {
    saveOobApproval(applicationId, { policy: 'manage', ...draft }, true);
    toast.success(toApprove > 0 ? `Approval saved. ${toApprove} pending ${toApprove === 1 ? 'change was' : 'changes were'} approved.` : 'Approval for out-of-band changes saved.');
    onSaved?.();
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      width={1120}
      icon={<DifferenceOutlined />}
      title="Set Up Out-of-Band Change Review"
      subtitle={`Choose which changes found in ${applicationName} become tasks for a reviewer. The rest are accepted automatically.`}
      footer={
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!dirty}>
            Save
          </Button>
        </div>
      }
    >
      {toApprove > 0 ? (
        <InfoBanner
          tone="warning"
          title={`${toApprove} Pending ${toApprove === 1 ? 'Task' : 'Tasks'} Will Be Accepted`}
          description="These tasks no longer need review, so saving accepts them."
        />
      ) : null}
      <SegmentedControl
        variant="compact"
        ariaLabel="Review setup"
        value={tab}
        onChange={(v) => setTab(v as 'rules' | 'reviewers')}
        options={[
          { value: 'rules', label: `Review Rules (${OOB_CHANGE_TYPES.filter((t) => draft.detect[t.id]).length})` },
          { value: 'reviewers', label: `Reviewers (${reviewerCount(draft.reviewers)})` },
        ]}
      />
      {tab === 'rules' ? (
        <OutOfBandReviewTable value={draft} onChange={setDraft} attributes={attributes} eventState={syncState} />
      ) : (
        <ReviewerFields value={draft.reviewers} onChange={(reviewers) => setDraft((d) => ({ ...d, reviewers }))} />
      )}
    </Drawer>
  );
}
