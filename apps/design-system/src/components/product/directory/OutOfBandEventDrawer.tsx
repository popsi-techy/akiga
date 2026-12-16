'use client';

/**
 * Approval for Inbound Changes: the Manage setup of the Inbound Change Approval card on Manage
 * Connections (prototype: OutOfBandTest), also opened from the Out-of-Band Changes list.
 *
 * Detection always runs on each fetch sync. This drawer only says, per change type, whether a
 * change found is held for review or approved automatically. One table, a row per change type:
 *
 *   Change            the type and what counts as one
 *   Connection        whether the fetch connection that finds it is enabled (its name on hover)
 *   Requires Review   a switch; off means Auto-Approved
 *   Reviewers         who reviews it (a chip picker opening the Reviewers modal)
 *   Attributes        attribute changes only: All, or the attributes watched
 *
 * Select rows to Require Review, Auto-Approve or Assign Reviewers for all of them at once.
 *
 * Saving sets the policy to Manage. Pending changes of types that no longer require review are
 * approved on save, and the drawer says how many before it happens.
 */
import * as React from 'react';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import DoneAllOutlined from '@mui/icons-material/DoneAllOutlined';
import GroupAddOutlined from '@mui/icons-material/GroupAddOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import {
  Button,
  Checkbox,
  ChipPicker,
  Avatar,
  DataTable,
  Drawer,
  IdentityCell,
  InfoBanner,
  Modal,
  MultiSelect,
  Radio,
  Section,
  StatusChip,
  Switch,
  useToast,
  type Column,
} from '@ds/components';
import { EVENT_KINDS, listConnectionEvents } from '@/data/connection-events';
import { listGovernanceTeamRows, listUserIdentities } from '@/data/directory';
import {
  OOB_CHANGE_TYPES,
  OOB_RECIPIENTS,
  OOB_SUBJECT_EVENT,
  oobTypeMeta,
  getOobSettings,
  mappedWatchableAttributes,
  oobApprovalPolicy,
  oobPendingToAutoApprove,
  recipientUnavailable,
  saveOobApproval,
  type OobChangeType,
  type OobNotifyRule,
  type OobRecipient,
} from '@/data/out-of-band';

interface Draft {
  detect: Record<OobChangeType, boolean>;
  watch: 'all' | 'selected';
  watchedAttributes: string[];
  reviewers: Record<OobChangeType, OobNotifyRule>;
}

/** The Reviewers modal: one change type, or every selected row at once. */
interface ReviewerEdit {
  types: OobChangeType[];
  roles: Record<OobRecipient, boolean>;
  teamIds: string[];
  userIds: string[];
  /** Ticked: its dropdown shows. Unticked on Apply drops the picks. */
  teamsOn: boolean;
  usersOn: boolean;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function draftOf(applicationId: string): Draft {
  const s = getOobSettings(applicationId);
  return { detect: s.detection.detect, watch: s.detection.watch, watchedAttributes: s.detection.watchedAttributes, reviewers: s.notifications };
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

type Row = (typeof OOB_CHANGE_TYPES)[number];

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
  const [draft, setDraft] = React.useState<Draft>(() => draftOf(applicationId));
  const [saved, setSaved] = React.useState<Draft>(draft);
  // Saving from Approve All switches the policy, so it counts as a change on its own.
  const [wasAuto, setWasAuto] = React.useState(false);
  const [selected, setSelected] = React.useState<string[]>([]);
  const [reviewerEdit, setReviewerEdit] = React.useState<ReviewerEdit | null>(null);
  const [attributeEdit, setAttributeEdit] = React.useState<{ watch: 'all' | 'selected'; watchedAttributes: string[] } | null>(null);

  React.useEffect(() => {
    if (!open) return;
    const d = draftOf(applicationId);
    setDraft(d);
    setSaved(d);
    setWasAuto(oobApprovalPolicy(getOobSettings(applicationId)) === 'auto');
    setSelected([]);
  }, [open, applicationId]);

  const attributes = React.useMemo(() => (open ? mappedWatchableAttributes(applicationId) : []), [open, applicationId]);
  const attributeLabel = React.useMemo(() => new Map(attributes.map((a) => [a.id, a.label])), [attributes]);
  const teams = React.useMemo(() => (open ? listGovernanceTeamRows() : []), [open]);
  const people = React.useMemo(() => (open ? listUserIdentities().filter((u) => u.status === 'active') : []), [open]);
  const teamOptions = React.useMemo(
    () => teams.map((t) => ({ value: t.id, label: t.name, description: `${t.reviewerCount} ${t.reviewerCount === 1 ? 'reviewer' : 'reviewers'}`, icon: <Avatar name={t.name} size="xs" kind="entity" /> })),
    [teams],
  );
  const userOptions = React.useMemo(
    () => people.map((u) => ({ value: u.id, label: u.name, description: u.email, icon: <Avatar name={u.name} size="xs" kind="person" /> })),
    [people],
  );
  const teamName = React.useMemo(() => new Map(listGovernanceTeamRows().map((t) => [t.id, t.name])), []);
  const userName = React.useMemo(() => new Map(listUserIdentities().map((u) => [u.id, u.name])), []);

  // Each change type is found only by its fetch's syncs, so say whether that sync runs.
  const syncState = React.useMemo(() => {
    const events = open ? listConnectionEvents(applicationId) : [];
    return (kind: (typeof OOB_SUBJECT_EVENT)[keyof typeof OOB_SUBJECT_EVENT]) => {
      const of = events.filter((e) => e.kind === kind);
      return of.length === 0 ? 'none' : of.some((e) => e.enabled) ? 'on' : 'off';
    };
  }, [open, applicationId]);

  const dirty = wasAuto || !same(draft, saved);
  const toApprove = open ? oobPendingToAutoApprove(applicationId, { policy: 'manage', detect: draft.detect }).length : 0;
  const typesOf = (ids: string[]) => ids as OobChangeType[];

  // Turning attribute changes on watches every attribute; Custom is a narrowing the admin opts into.
  const setReview = (types: OobChangeType[], on: boolean) =>
    setDraft((d) => ({
      ...d,
      detect: { ...d.detect, ...Object.fromEntries(types.map((t) => [t, on])) },
      watch: on && types.includes('attribute-changed') && !d.detect['attribute-changed'] ? 'all' : d.watch,
    }));

  const openReviewers = (types: OobChangeType[]) => {
    const first = draft.reviewers[types[0]];
    setReviewerEdit({
      types,
      roles: Object.fromEntries(OOB_RECIPIENTS.map((r) => [r.id, first[r.id]])) as Record<OobRecipient, boolean>,
      teamIds: first.teamIds,
      userIds: first.userIds,
      teamsOn: first.teamIds.length > 0,
      usersOn: first.userIds.length > 0,
    });
  };

  /** Writes the modal's reviewers to its types, each keeping only the roles it can have; turns review on. */
  const applyReviewers = () => {
    if (!reviewerEdit) return;
    const { types, roles } = reviewerEdit;
    const teamIds = reviewerEdit.teamsOn ? reviewerEdit.teamIds : [];
    const userIds = reviewerEdit.usersOn ? reviewerEdit.userIds : [];
    setDraft((d) => ({
      ...d,
      detect: { ...d.detect, ...Object.fromEntries(types.map((t) => [t, true])) },
      watch: types.includes('attribute-changed') && !d.detect['attribute-changed'] ? 'all' : d.watch,
      reviewers: {
        ...d.reviewers,
        ...Object.fromEntries(
          types.map((t) => [t, { ...d.reviewers[t], ...Object.fromEntries(OOB_RECIPIENTS.map((r) => [r.id, !recipientUnavailable(t, r.id) && roles[r.id]])), teamIds, userIds }]),
        ),
      },
    }));
    if (types.length > 1) setSelected([]);
    setReviewerEdit(null);
  };

  const save = () => {
    saveOobApproval(applicationId, { policy: 'manage', ...draft }, true);
    toast.success(toApprove > 0 ? `Approval saved. ${toApprove} pending ${toApprove === 1 ? 'change was' : 'changes were'} approved.` : 'Approval for inbound changes saved.');
    onSaved?.();
    onClose();
  };

  const reviewerItems = (t: OobChangeType) => {
    const r = draft.reviewers[t];
    return [
      ...OOB_RECIPIENTS.filter((x) => !recipientUnavailable(t, x.id) && r[x.id]).map((x) => ({ id: x.id, name: x.label })),
      ...r.teamIds.map((id) => ({ id, name: teamName.get(id) ?? id })),
      ...r.userIds.map((id) => ({ id, name: userName.get(id) ?? id })),
    ];
  };

  const columns: Column<Row>[] = [
    {
      id: 'change',
      header: 'Task',
      wrap: true,
      render: (t) => <IdentityCell name={t.changeLabel} email={t.description} kind="entity" />,
    },
    {
      id: 'sync',
      header: 'Event Type',
      width: 240,
      render: (t) => {
        const kind = OOB_SUBJECT_EVENT[t.subject];
        const state = syncState(kind);
        const fetch = EVENT_KINDS.find((k) => k.value === kind)?.label ?? '';
        return (
          // The fetch that finds this change, then whether that connection is on.
          <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 truncate">{fetch}</span>
            <span className="inline-flex shrink-0">
              {state === 'on' ? (
                <StatusChip intent="success" label="Enabled" />
              ) : state === 'off' ? (
                <StatusChip intent="warning" label="Disabled" />
              ) : (
                <StatusChip intent="neutral" label="Not Configured" />
              )}
            </span>
          </span>
        );
      },
    },
    {
      id: 'review',
      header: 'Needs Review',
      width: 136,
      render: (t) => (
        <Switch checked={draft.detect[t.id]} onChange={(_, v) => setReview([t.id], v)} inputProps={{ 'aria-label': `${t.changeLabel} needs review` }} />
      ),
    },
    {
      id: 'reviewers',
      header: 'Reviewers',
      width: 230,
      render: (t) => {
        if (!draft.detect[t.id]) return <StatusChip intent="info" dot={false} label="Auto-Approved" />;
        const items = reviewerItems(t.id);
        return (
          <ChipPicker
            items={items}
            addLabel="Administrators Only"
            editLabel={`Reviewers of ${t.changeLabel}: ${items.map((i) => i.name).join(', ')}. Edit.`}
            onClick={() => openReviewers([t.id])}
          />
        );
      },
    },
    {
      id: 'attributes',
      header: 'Attributes',
      width: 180,
      render: (t) => {
        if (t.id !== 'attribute-changed' || !draft.detect[t.id]) return <span className="text-text-tertiary">—</span>;
        const items =
          draft.watch === 'all'
            ? [{ id: 'all', name: `All Attributes (${attributes.length})` }]
            : draft.watchedAttributes.map((id) => ({ id, name: attributeLabel.get(id) ?? id }));
        return (
          <ChipPicker
            compact
            items={items}
            addLabel="Select Attributes"
            editLabel={`Attributes to watch: ${items.map((i) => i.name).join(', ')}. Edit.`}
            onClick={() => setAttributeEdit({ watch: draft.watch, watchedAttributes: draft.watchedAttributes })}
          />
        );
      },
    },
  ];

  const editTypes = reviewerEdit?.types ?? [];
  const editTitle =
    editTypes.length === 1
      ? `Assign Reviewers to ${OOB_CHANGE_TYPES.find((x) => x.id === editTypes[0])!.changeLabel}`
      : `Assign Reviewers to ${editTypes.length} Changes`;

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        width={1120}
        icon={<DifferenceOutlined />}
        title="Set Up Inbound Change Review"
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
        <DataTable<Row>
            layout="fixed"
            columns={columns}
            rows={OOB_CHANGE_TYPES}
                selectable
            selectedIds={selected}
            onSelectionChange={setSelected}
            selectionToolbar={
              <>
                <Button variant="tertiary" size="sm" startIcon={<RuleOutlined sx={{ fontSize: 18 }} />} onClick={() => (setReview(typesOf(selected), true), setSelected([]))}>
                  Require Review
                </Button>
                <Button variant="tertiary" size="sm" startIcon={<DoneAllOutlined sx={{ fontSize: 18 }} />} onClick={() => (setReview(typesOf(selected), false), setSelected([]))}>
                  Auto-Approve
                </Button>
                <Button variant="tertiary" size="sm" startIcon={<GroupAddOutlined sx={{ fontSize: 18 }} />} onClick={() => openReviewers(typesOf(selected))}>
                  Assign Reviewers
                </Button>
              </>
            }
          />
      </Drawer>

      <Modal
        open={reviewerEdit !== null}
        onClose={() => setReviewerEdit(null)}
        width={520}
        icon={<GroupAddOutlined />}
        title={editTitle}
        subtitle={
          editTypes.length > 1
            ? 'Replaces the reviewers of each selected change and turns its review on. Administrators can always review.'
            : 'Administrators can always review.'
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setReviewerEdit(null)}>
              Cancel
            </Button>
            <Button onClick={applyReviewers}>Apply</Button>
          </div>
        }
      >
        {reviewerEdit ? (
          <>
            <div className="space-y-2.5">
              {OOB_RECIPIENTS.map((r) => {
                // A role is offered when any of the types can use it; it is written only where it can.
                const usable = editTypes.some((t) => !recipientUnavailable(t, r.id));
                // Some selected changes can use it: name those. None can: say why.
                const applies = editTypes.filter((t) => !recipientUnavailable(t, r.id));
                const why = editTypes.map((t) => recipientUnavailable(t, r.id)).find(Boolean);
                const reason =
                  applies.length === editTypes.length
                    ? null
                    : applies.length > 0
                      ? `applies only to ${applies.map((t) => oobTypeMeta(t).changeLabel).join(', ')}`
                      : why
                        ? why.charAt(0).toLowerCase() + why.slice(1)
                        : null;
                return (
                  <div key={r.id} className="flex min-w-0 items-baseline gap-x-1.5">
                    <span className="shrink-0 whitespace-nowrap">
                      <Checkbox
                        label={r.label}
                        checked={usable && reviewerEdit.roles[r.id]}
                        disabled={!usable}
                        onChange={(v) => setReviewerEdit({ ...reviewerEdit, roles: { ...reviewerEdit.roles, [r.id]: v } })}
                      />
                    </span>
                    {/* Outside the checkbox, so a disabled role does not fade the reason with it. */}
                    {reason ? (
                      <span className="min-w-0 text-caption-medium text-text-secondary">
                        ({reason})
                      </span>
                    ) : null}
                  </div>
                );
              })}
              <div>
                <Checkbox label="Governance Teams" checked={reviewerEdit.teamsOn} onChange={(v) => setReviewerEdit({ ...reviewerEdit, teamsOn: v })} />
                {reviewerEdit.teamsOn ? (
                  <div className="ml-7 mt-2">
                    <MultiSelect
                      ariaLabel="Reviewing governance teams"
                      options={teamOptions}
                      value={reviewerEdit.teamIds}
                      onChange={(v) => setReviewerEdit({ ...reviewerEdit, teamIds: v })}
                      emptyLabel="Select governance teams"
                      maxChips={2}
                      searchable
                      selectAll
                      searchPlaceholder="Search governance teams"
                    />
                  </div>
                ) : null}
              </div>
              <div>
                <Checkbox label="Specific User Identities" checked={reviewerEdit.usersOn} onChange={(v) => setReviewerEdit({ ...reviewerEdit, usersOn: v })} />
                {reviewerEdit.usersOn ? (
                  <div className="ml-7 mt-2">
                    <MultiSelect
                      ariaLabel="Reviewing user identities"
                      options={userOptions}
                      value={reviewerEdit.userIds}
                      onChange={(v) => setReviewerEdit({ ...reviewerEdit, userIds: v })}
                      emptyLabel="Select user identities"
                      maxChips={2}
                      searchable
                      selectAll
                      searchPlaceholder="Search user identities"
                    />
                  </div>
                ) : null}
              </div>
            </div>
          </>
        ) : null}
      </Modal>

      <Modal
        open={attributeEdit !== null}
        onClose={() => setAttributeEdit(null)}
        width={520}
        icon={<TuneOutlined />}
        title="Choose Attributes to Watch"
        subtitle="Pick the account attributes whose changes are held for review. Changes to other attributes are approved automatically."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAttributeEdit(null)}>
              Cancel
            </Button>
            <Button
              disabled={attributeEdit?.watch === 'selected' && attributeEdit.watchedAttributes.length === 0}
              onClick={() => {
                if (attributeEdit) setDraft({ ...draft, ...attributeEdit });
                setAttributeEdit(null);
              }}
            >
              Apply
            </Button>
          </div>
        }
      >
        {attributeEdit ? (
          <Section title="Watch">
            <div role="radiogroup" aria-label="Attributes to watch" className="flex items-center gap-6">
              <Radio checked={attributeEdit.watch === 'all'} onChange={() => setAttributeEdit({ ...attributeEdit, watch: 'all' })} label={`All Attributes (${attributes.length})`} />
              <Radio checked={attributeEdit.watch === 'selected'} onChange={() => setAttributeEdit({ ...attributeEdit, watch: 'selected' })} label="Custom" />
            </div>
            {attributeEdit.watch === 'selected' ? (
              <div className="mt-3">
                <MultiSelect
                  ariaLabel="Attributes to watch"
                  options={[...attributes.filter((a) => a.group === 'standard'), ...attributes.filter((a) => a.group === 'custom')].map((a) => ({
                    value: a.id,
                    label: a.label,
                    group: attributes.some((x) => x.group === 'custom') ? (a.group === 'custom' ? 'Custom Attributes' : 'Predefined Attributes') : undefined,
                  }))}
                  value={attributeEdit.watchedAttributes}
                  onChange={(v) => setAttributeEdit({ ...attributeEdit, watchedAttributes: v })}
                  emptyLabel="Select attributes"
                  maxChips={3}
                  selectAll
                  searchable
                  searchPlaceholder="Search attributes"
                />
                {attributeEdit.watchedAttributes.length === 0 ? <p className="mt-1 text-caption text-danger">Choose at least one attribute, or watch all of them.</p> : null}
              </div>
            ) : null}
          </Section>
        ) : null}
      </Modal>

    </>
  );
}
