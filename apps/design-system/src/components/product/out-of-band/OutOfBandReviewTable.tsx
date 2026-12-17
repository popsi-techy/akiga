'use client';

/**
 * Which changes made outside IGA need review, and by whom: one Reviewers setting for every change,
 * then a row per change type with Needs Detection and (attribute changes only) the attributes
 * watched. Select rows to change several at once.
 *
 * Shared by one application's review setup and an Out-of-Band Detection Policy. Controlled: the
 * caller owns the rules and decides when they are saved.
 */
import * as React from 'react';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import DoneAllOutlined from '@mui/icons-material/DoneAllOutlined';
import GroupAddOutlined from '@mui/icons-material/GroupAddOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import {
  Avatar,
  Button,
  Checkbox,
  ChipPicker,
  DataTable,
  IdentityCell,
  Modal,
  MultiSelect,
  Radio,
  Section,
  SettingsRow,
  StatusChip,
  Switch,
  type Column,
} from '@ds/components';
import { EVENT_KINDS, type EventKind } from '@/data/connection-events';
import { listGovernanceTeamRows, listUserIdentities } from '@/data/directory';
import {
  OOB_CHANGE_TYPES,
  OOB_RECIPIENTS,
  OOB_SUBJECT_EVENT,
  type OobChangeType,
  type OobRecipient,
  type OobReviewRules,
  type WatchableAttribute,
} from '@/data/out-of-band';

/** The Reviewers modal. */
interface ReviewerEdit {
  roles: Record<OobRecipient, boolean>;
  teamIds: string[];
  userIds: string[];
  /** Ticked: its dropdown shows. Unticked on Apply drops the picks. */
  teamsOn: boolean;
  usersOn: boolean;
}

type Row = (typeof OOB_CHANGE_TYPES)[number];

/** The changes a role cannot review. Those are left to the other reviewers. */
const ROLE_NOTE: Partial<Record<OobRecipient, string>> = {
  entitlementOwner: 'only for entitlements granted or revoked',
  userManager: 'not for new accounts or new entitlements',
};

const typesOf = (ids: string[]) => ids as OobChangeType[];

export function OutOfBandReviewTable({
  value: draft,
  onChange,
  attributes,
  eventState,
}: {
  value: OobReviewRules;
  onChange: (rules: OobReviewRules) => void;
  /** The attributes a change can be watched on. */
  attributes: WatchableAttribute[];
  /** For one application: whether the fetch that finds a change runs. Adds the Event Type column. */
  eventState?: (kind: EventKind) => 'on' | 'off' | 'none';
}) {
  const setDraft = (change: (d: OobReviewRules) => OobReviewRules) => onChange(change(draft));
  const [selected, setSelected] = React.useState<string[]>([]);
  const [reviewerEdit, setReviewerEdit] = React.useState<ReviewerEdit | null>(null);
  const [attributeEdit, setAttributeEdit] = React.useState<{ watch: 'all' | 'selected'; watchedAttributes: string[] } | null>(null);

  const attributeLabel = React.useMemo(() => new Map(attributes.map((a) => [a.id, a.label])), [attributes]);
  const teams = React.useMemo(() => listGovernanceTeamRows(), []);
  const people = React.useMemo(() => listUserIdentities().filter((u) => u.status === 'active'), []);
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


  // Turning attribute changes on watches every attribute; Custom is a narrowing the admin opts into.
  const setReview = (types: OobChangeType[], on: boolean) =>
    setDraft((d) => ({
      ...d,
      detect: { ...d.detect, ...Object.fromEntries(types.map((t) => [t, on])) },
      watch: on && types.includes('attribute-changed') && !d.detect['attribute-changed'] ? 'all' : d.watch,
    }));

  const openReviewers = () => {
    const { teamIds, userIds, ...roles } = draft.reviewers;
    setReviewerEdit({ roles, teamIds, userIds, teamsOn: teamIds.length > 0, usersOn: userIds.length > 0 });
  };

  const applyReviewers = () => {
    if (!reviewerEdit) return;
    const { roles, teamsOn, teamIds, usersOn, userIds } = reviewerEdit;
    setDraft((d) => ({ ...d, reviewers: { ...roles, teamIds: teamsOn ? teamIds : [], userIds: usersOn ? userIds : [] } }));
    setReviewerEdit(null);
  };

  const reviewers = [
    ...OOB_RECIPIENTS.filter((r) => draft.reviewers[r.id]).map((r) => ({ id: r.id as string, name: r.label })),
    ...draft.reviewers.teamIds.map((id) => ({ id, name: teamName.get(id) ?? id })),
    ...draft.reviewers.userIds.map((id) => ({ id, name: userName.get(id) ?? id })),
  ];

  const columns: Column<Row>[] = [
    {
      id: 'change',
      header: 'Task',
      wrap: true,
      render: (t) => <IdentityCell name={t.changeLabel} email={t.description} kind="entity" />,
    },
    {
      id: 'review',
      header: 'Needs Detection',
      width: 156,
      render: (t) => (
        <Switch checked={draft.detect[t.id]} onChange={(_, v) => setReview([t.id], v)} inputProps={{ 'aria-label': `${t.changeLabel} needs detection` }} />
      ),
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

  // Only one application has connections to report on; a policy's rules hold whatever they are.
  if (eventState) {
    columns.splice(1, 0, {
      id: 'sync',
      header: 'Event Type',
      width: 240,
      render: (t) => {
        const kind = OOB_SUBJECT_EVENT[t.subject];
        const state = eventState(kind);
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
    });
  }

  return (
    <div className="flex flex-col gap-4">
      <SettingsRow
        surface="subtle"
        title="Reviewers"
        description="They review every change that needs it. Administrators can always review."
      >
        <ChipPicker
          items={reviewers}
          addLabel="Select Reviewers"
          editLabel={`Reviewers: ${reviewers.map((r) => r.name).join(', ')}. Edit.`}
          onClick={openReviewers}
        />
      </SettingsRow>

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
          </>
        }
      />

      <Modal
        open={reviewerEdit !== null}
        onClose={() => setReviewerEdit(null)}
        width={520}
        icon={<GroupAddOutlined />}
        title="Select Reviewers"
        subtitle="These reviewers are used for every change. Administrators can always review."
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
              {OOB_RECIPIENTS.map((r) => (
                <div key={r.id} className="flex min-w-0 items-baseline gap-x-1.5">
                  <span className="shrink-0 whitespace-nowrap">
                    <Checkbox
                      label={r.label}
                      checked={reviewerEdit.roles[r.id]}
                      onChange={(v) => setReviewerEdit({ ...reviewerEdit, roles: { ...reviewerEdit.roles, [r.id]: v } })}
                    />
                  </span>
                  {ROLE_NOTE[r.id] ? <span className="min-w-0 text-caption-medium text-text-secondary">({ROLE_NOTE[r.id]})</span> : null}
                </div>
              ))}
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
                if (attributeEdit) onChange({ ...draft, ...attributeEdit });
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
                {attributeEdit.watchedAttributes.length === 0 ? <p role="alert" className="mt-1 text-caption text-danger">Choose at least one attribute, or watch all of them.</p> : null}
              </div>
            ) : null}
          </Section>
        ) : null}
      </Modal>
    </div>
  );
}
