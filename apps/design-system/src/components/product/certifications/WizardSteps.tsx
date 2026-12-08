'use client';

import * as React from 'react';
import AddIcon from '@mui/icons-material/Add';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
// Card headers take filled icons only. `Apps` and `Schedule` look filled in a
// picker but ship the same path as their Outlined twins — `check:icons` blocks
// them, which is how these two got caught.
import Assignment from '@mui/icons-material/Assignment';
import Groups from '@mui/icons-material/Groups';
import WatchLater from '@mui/icons-material/WatchLater';
import EditOutlined from '@mui/icons-material/EditOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import PersonOutline from '@mui/icons-material/PersonOutline';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import {
  Button,
  Card,
  Checkbox,
  DataTable,
  Avatar,
  EmptyState,
  IdentityCell,
  InfoBanner,
  type Column,
  DatePicker,
  Input,
  OverflowChips,
  PickerSlot,
  Select,
  Switch,
  Tooltip,
  type SelectOption,
} from '@ds/components';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { listApps } from '@/data/catalog';
import { listUserIdentities, listGovernanceTeamRows } from '@/data/directory';
import { TableSelectDrawer } from '../automation/TableSelectDrawer';
import {
  INTERVAL_LABEL,
  OUTCOME_LABEL,
  type Certification,
  type LaunchType,
  type OutcomeAction,
  type RecurrenceInterval,
} from '@/data/certifications';
import { CERT_STATUS_META, formatDate } from './certification-labels';
import { ApplicationAvatar } from '@/components/product/directory/appResources';
import { ownerAssignments, type OwnerAssignment } from '@/data/entitlement-owner-review';
import { TypedPreview } from './TypeSteps';

export type Patch = (next: Partial<Certification>) => void;

/**
 * How the steps are numbered: five for most reviews, four for an Orphan Account Review, which has
 * no review configuration step. Each step names its place in the five; the wizard maps it.
 */
export const StepNumbering = React.createContext<{ total: number; number: (step: number) => number }>({
  total: 5,
  number: (n) => n,
});

/** Shared heading for the left column of every step. */
export function StepHeading({ step, title, description }: { step: number; title: string; description: string }) {
  const numbering = React.useContext(StepNumbering);
  return (
    <div className="mb-5">
      <p className="text-body-sm-strong text-brand">
        Step {numbering.number(step)} of {numbering.total}
      </p>
      <h2 className="mt-1 text-h4 text-text-primary">{title}</h2>
      <p className="mt-1 text-body-sm text-text-secondary">{description}</p>
    </div>
  );
}

// ---- 1. Details --------------------------------------------------------

export function DetailsStep({
  draft,
  patch,
  apps: appsMode = 'required',
}: {
  draft: Certification;
  patch: Patch;
  /**
   * `required` for most reviews; `optional` when leaving it empty means every application (Orphan
   * Account Review); `none` when the review is not scoped by application (Role Owner Review).
   */
  apps?: 'required' | 'optional' | 'none';
}) {
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const apps = listApps();
  const chosen = apps.filter((a) => draft.applicationIds.includes(a.id));

  return (
    <>
      <StepHeading
        step={1}
        title="Certification Details"
        description={
          appsMode === 'none'
            ? 'Name it, and describe why the review is run.'
            : appsMode === 'optional'
              ? 'Name it, and choose which applications the review covers, or leave it empty for all of them.'
              : 'Name it, and choose which applications the review covers.'
        }
      />

      <div className="max-w-2xl space-y-5">
        <Input
          label="Name"
          required
          hint="Reviewers see this in their queue. Name it after what is being reviewed and when."
          placeholder="Enter a review name e.g. Finance access review Q3"
          size="sm"
          value={draft.name}
          onChange={(e) => patch({ name: e.target.value })}
        />
        <Input
          label="Description"
          hint="Tells a reviewer why they were asked, which is what makes them decide rather than approve everything."
          placeholder="Describe its scope e.g. Quarterly review of Finance access to SAP S/4HANA"
          size="sm"
          multiline
          minRows={3}
          value={draft.description}
          onChange={(e) => patch({ description: e.target.value })}
        />

        {appsMode !== 'none' && (
        <div>
          <div className="mb-2 text-body-sm-strong text-text-secondary">
            Applications {appsMode === 'required' && <span className="text-danger">*</span>}
          </div>
          <PickerSlot
            icon={<AppsOutlined />}
            title={
              chosen.length === 0
                ? appsMode === 'optional'
                  ? 'All Applications'
                  : 'No Applications Chosen'
                : `${chosen.length} application${chosen.length === 1 ? '' : 's'} selected`
            }
            hint={
              chosen.length === 0
                ? 'The review covers the access user identities hold in these systems.'
                : 'Edit which systems this review covers.'
            }
            summary={chosen.length > 0 ? <OverflowChips items={chosen} max={1} /> : undefined}
            // A pencil once something is chosen, not "Add applications": the
            // drawer opens with the current picks selected, so it edits the set
            // rather than appending to it. `PickerSlot` owns how that pencil
            // looks, so every filled slot offers editing the same way.
            {...(chosen.length === 0
              ? {
                  action: (
                    <Button variant="secondary" startIcon={<AddIcon />} onClick={() => setPickerOpen(true)}>
                      Add Applications
                    </Button>
                  ),
                }
              : { onEdit: () => setPickerOpen(true), editLabel: 'Edit applications' })}
          />
        </div>
        )}
      </div>

      <TableSelectDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add Applications"
        subtitle="The certification covers access held in the selected applications."
        icon={<AppsOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Application"
        renderAvatar={(r) => <ApplicationAvatar id={r.id} name={r.name} />}
        entity="application"
        rows={apps.map((a) => ({ id: a.id, name: a.name, description: a.description }))}
        selectedIds={draft.applicationIds}
        showRisk={false}
        onApply={(ids) => patch({ applicationIds: ids })}
      />
    </>
  );
}

// ---- 2. Users ----------------------------------------------------------

export function UsersStep({ draft, patch }: { draft: Certification; patch: Patch }) {
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const users = listUserIdentities();
  const chosen = users.filter((u) => draft.userIds.includes(u.id));

  return (
    <>
      <StepHeading
        step={2}
        title="Users Under Review"
        description="Choose the users whose access reviewers will certify or revoke."
      />

      {/* One row in both states, like the applications slot on step 1. This step
          used to grow a card listing every chosen person, each with its own remove
          button — which broke the property the slot exists for: the step changed
          shape and height the moment anything was picked, and a review of forty
          people scrolled past its own footer.

          Removal did not have to move with it. The drawer preselects and replaces
          rather than appending, so taking someone out happens there, in a
          searchable table beside a running selection panel — which is where you
          want to be when the set is large, and the only place the inline list was
          ever better was when it was short. */}
      <div className="max-w-2xl">
        <PickerSlot
          icon={<PersonOutline />}
          title={
            chosen.length === 0
              ? 'No Users Chosen'
              : `${chosen.length} user${chosen.length === 1 ? '' : 's'} to review`
          }
          hint={
            chosen.length === 0
              ? "No access is reviewed until you add user identities here."
              : 'Edit whose access reviewers will decide on.'
          }
          summary={chosen.length > 0 ? <OverflowChips items={chosen} /> : undefined}
          {...(chosen.length === 0
            ? {
                action: (
                  <Button startIcon={<AddIcon />} onClick={() => setPickerOpen(true)}>
                    Add Users
                  </Button>
                ),
              }
            : { onEdit: () => setPickerOpen(true), editLabel: 'Edit users' })}
        />
      </div>

      <TableSelectDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add Users"
        subtitle="Reviewers certify or revoke these users' access in the selected applications."
        icon={<PersonOutline sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="User"
        descriptionHeader="Email"
        entity="user"
        avatarKind="person"
        rows={users.map((u) => ({ id: u.id, name: u.name, description: u.email }))}
        selectedIds={draft.userIds}
        onApply={(ids) => patch({ userIds: ids })}
      />
    </>
  );
}

// ---- 3. Review configuration -------------------------------------------

/** A reviewer choice: a checkbox that owns a row, and optional detail beneath. */
function ReviewerOption({
  checked,
  onChange,
  title,
  description,
  children,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  title: string;
  description: string;
  children?: React.ReactNode;
}) {
  return (
    <div className="rounded-xl border border-border bg-surface px-5 py-4">
      <Checkbox checked={checked} onChange={onChange} label={
        <span className="block">
          <span className="block text-body-strong text-text-primary">{title}</span>
          <span className="mt-0.5 block text-body-sm text-text-secondary">{description}</span>
        </span>
      } />
      {/* Detail appears only once the option is on — an always-visible picker for
          a reviewer nobody selected is a question that was never asked. */}
      {checked && children && <div className="mt-4 pl-7">{children}</div>}
    </div>
  );
}

function ToggleRow({
  label,
  tip,
  checked,
  onChange,
}: {
  label: string;
  tip: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-subtle px-4 py-3">
      <div className="flex min-w-0 items-center gap-1.5">
        <span className="truncate text-body-sm-strong text-text-primary">{label}</span>
        <Tooltip title={tip} placement="top">
          <span
            tabIndex={0}
            role="img"
            aria-label={`About ${label}`}
            className="grid h-4 w-4 shrink-0 place-items-center rounded-full text-icon-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <InfoOutlined sx={{ fontSize: 15 }} />
          </span>
        </Tooltip>
      </div>
      <Switch size="sm" checked={checked} onChange={(e) => onChange(e.target.checked)} inputProps={{ 'aria-label': label }} />
    </div>
  );
}

const OUTCOME_OPTIONS: SelectOption[] = (['remove', 'suspend', 'keep'] as OutcomeAction[]).map((v) => ({
  value: v,
  label: OUTCOME_LABEL[v],
}));

// ---- 2. Entitlement owners (Entitlement Owner Review) ---------------------

/**
 * Who reviews what. Nothing to pick: the reviewers of this review are the owners already recorded
 * on each entitlement, so the step shows them, and asks only for what the data cannot answer:
 * who decides for an entitlement nobody owns.
 */
export function EntitlementOwnersStep({ draft, patch }: { draft: Certification; patch: Patch }) {
  const { assignments, unowned } = ownerAssignments(draft);
  const owners = assignments.filter((a) => !a.fallback);
  const entitlements = new Set(assignments.flatMap((a) => a.entitlements.map((e) => e.entitlement.id)));
  unowned.forEach((e) => entitlements.add(e.entitlement.id));
  const people = listUserIdentities().filter((u) => u.kind === 'internal');

  const columns: Column<OwnerAssignment & { id: string }>[] = [
    {
      id: 'owner',
      header: 'Owner',
      width: 240,
      value: (r) => r.reviewerName,
      render: (r) => <IdentityCell name={r.reviewerName} />,
    },
    {
      id: 'entitlements',
      header: 'Entitlements Owned',
      value: (r) => r.entitlements.length,
      render: (r) => (
        <span className="block truncate text-text-primary" title={r.entitlements.map((e) => e.entitlement.name).join(', ')}>
          {r.entitlements.map((e) => e.entitlement.name).join(', ')}
        </span>
      ),
    },
    {
      id: 'items',
      header: 'Items to Review',
      width: 140,
      align: 'right',
      value: (r) => r.items,
      render: (r) => <span className="tabular-nums text-text-primary">{r.items}</span>,
    },
  ];

  return (
    <>
      <StepHeading
        step={2}
        title="Entitlement Owners"
        description="Each owner reviews who holds the entitlements they own. Owners are taken from each entitlement."
      />

      {draft.applicationIds.length === 0 ? (
        <div className="max-w-3xl rounded-lg border border-border py-10">
          <EmptyState
            icon={<ShieldOutlined />}
            title="Select Applications First"
            description="The owners appear once the review covers at least one application."
          />
        </div>
      ) : (
        <div className="max-w-3xl space-y-5">
          <p className="text-body-sm text-text-secondary">
            {entitlements.size} entitlement{entitlements.size === 1 ? '' : 's'} in use, reviewed by {owners.length}{' '}
            owner{owners.length === 1 ? '' : 's'}.
          </p>

          {unowned.length > 0 && (
            <div className="space-y-3 rounded-lg border border-border p-4">
              <InfoBanner
                tone="warning"
                title={`No Owner (${unowned.length})`}
                description={`${unowned.map((e) => e.entitlement.name).join(', ')}. Choose who reviews these, or their access goes unreviewed.`}
              />
              <div className="max-w-sm">
                <Select
                  label="Reviewer for Unowned Entitlements"
                  required
                  searchable
                  placeholder="Select user identity"
                  options={people.map((u) => ({ value: u.id, label: u.name, description: u.email, icon: <Avatar name={u.name} size="sm" kind="person" /> }))}
                  value={draft.fallbackReviewerId ?? ''}
                  onChange={(v) => patch({ fallbackReviewerId: v || undefined })}
                />
              </div>
            </div>
          )}

          <Card title={`Owners (${owners.length})`} icon={<Groups />} padding="none">
            <DataTable
              layout="fixed"
              columns={columns}
              rows={owners.map((o) => ({ ...o, id: o.reviewerId }))}
              emptyTitle="No Owners"
              emptyMessage="None of the entitlements in these applications has an owner."
            />
          </Card>
        </div>
      )}
    </>
  );
}

export function ReviewConfigStep({
  draft,
  patch,
  ownersOnly = false,
}: {
  draft: Certification;
  patch: Patch;
  /** Entitlement Owner Review: the reviewers are fixed, so only the outcomes are asked. */
  ownersOnly?: boolean;
}) {
  const [teamPickerOpen, setTeamPickerOpen] = React.useState(false);
  const teams = listGovernanceTeamRows();
  const chosenTeams = teams.filter((t) => draft.reviewers.governanceTeamIds.includes(t.id));

  const setReviewers = (next: Partial<Certification['reviewers']>) =>
    patch({ reviewers: { ...draft.reviewers, ...next } });
  const setOutcome = (next: Partial<Certification['outcome']>) =>
    patch({ outcome: { ...draft.outcome, ...next } });

  return (
    <>
      <StepHeading
        step={3}
        title={ownersOnly ? 'Review Outcomes' : 'Reviewers and Outcomes'}
        description={
          ownersOnly
            ? 'The outcome for revoked or unreviewed access, and the options reviewers get.'
            : 'Select at least one reviewer and the outcome for revoked or unreviewed access.'
        }
      />

      {!ownersOnly && (
      <div className="max-w-3xl space-y-3">
        <ReviewerOption
          checked={draft.reviewers.manager}
          onChange={(v) => setReviewers({ manager: v })}
          title="User Manager"
          description="The user's direct manager, accountable for the user's day-to-day responsibilities."
        />

        <ReviewerOption
          checked={draft.reviewers.entitlementOwners}
          onChange={(v) => setReviewers({ entitlementOwners: v })}
          title="Entitlement Owners"
          description="The owner accountable for each entitlement, who knows what it grants."
        />

        <ReviewerOption
          checked={draft.reviewers.governanceTeams}
          onChange={(v) => setReviewers({ governanceTeams: v, governanceTeamIds: v ? draft.reviewers.governanceTeamIds : [] })}
          title="Governance Team"
          description="Any member of the selected teams can review, for accountability held by a team rather than one owner."
        >
          {chosenTeams.length > 0 ? (
            <div className="mb-3 flex flex-wrap gap-2">
              {chosenTeams.map((t) => (
                <span key={t.id} className="rounded-pill bg-subtle px-2.5 py-1 text-caption text-text-secondary">
                  {t.name}
                </span>
              ))}
            </div>
          ) : (
            <p className="mb-3 text-body-sm text-text-tertiary">No teams chosen yet — nobody would be asked.</p>
          )}
          <Button variant="secondary" size="sm" startIcon={<GroupsOutlined />} onClick={() => setTeamPickerOpen(true)}>
            {chosenTeams.length > 0 ? 'Change Teams' : 'Choose Teams'}
          </Button>
        </ReviewerOption>
      </div>
      )}

      <div className={ownersOnly ? 'max-w-3xl' : 'mt-8 max-w-3xl'}>
        {!ownersOnly && <h3 className="text-h5 text-text-primary">Review Outcomes</h3>}
        <p className="mt-1 text-body-sm text-text-secondary">
          Both default to removing it. A review that keeps access by default is a formality, not a
          control.
        </p>

        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <Select
            label="When a reviewer rejects it"
            required
            options={OUTCOME_OPTIONS}
            value={draft.outcome.rejection}
            onChange={(v) => setOutcome({ rejection: v as OutcomeAction })}
          />
          <Select
            label="When nobody reviews it in time"
            required
            options={OUTCOME_OPTIONS}
            value={draft.outcome.noReview}
            onChange={(v) => setOutcome({ noReview: v as OutcomeAction })}
          />
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          <ToggleRow
            label="Allow Conditional Decisions"
            tip="A reviewer can keep the access on condition — for example until a named date — instead of only keep or remove."
            checked={draft.outcome.conditionalCertification}
            onChange={(v) => setOutcome({ conditionalCertification: v })}
          />
          <ToggleRow
            label="Allow Bulk Decisions"
            tip="A reviewer can decide many rows at once. Faster, and the most common way a review turns into rubber-stamping."
            checked={draft.outcome.bulkAction}
            onChange={(v) => setOutcome({ bulkAction: v })}
          />
        </div>
      </div>

      <TableSelectDrawer
        open={teamPickerOpen}
        onClose={() => setTeamPickerOpen(false)}
        title="Governance Teams"
        subtitle="Anyone in these teams can make the decision."
        icon={<GroupsOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Governance Team"
        entity="governance team"
        rows={teams.map((t) => ({ id: t.id, name: t.name, description: t.description }))}
        selectedIds={draft.reviewers.governanceTeamIds}
        showRisk={false}
        onApply={(ids) => setReviewers({ governanceTeamIds: ids })}
      />
    </>
  );
}

// ---- 4. Timeline -------------------------------------------------------

const DURATION_OPTIONS: SelectOption[] = [
  { value: '7', label: '7 days' },
  { value: '10', label: '10 days' },
  { value: '14', label: '14 days' },
  { value: '21', label: '21 days' },
  { value: '30', label: '30 days' },
];

export function TimelineStep({ draft, patch }: { draft: Certification; patch: Patch }) {
  const setTimeline = (next: Partial<Certification['timeline']>) =>
    patch({ timeline: { ...draft.timeline, ...next } });

  return (
    <>
      <StepHeading
        step={4}
        title="Timeline"
        description="Set the launch date and the deadline for reviewer decisions."
      />

      <div className="max-w-3xl space-y-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Launch"
            required
            helperText="Manual waits for you to press Launch."
            options={[
              { value: 'manual', label: 'When I launch it' },
              { value: 'scheduled', label: 'On a Date' },
            ]}
            value={draft.timeline.launchType}
            onChange={(v) => setTimeline({ launchType: v as LaunchType })}
          />
          {draft.timeline.launchType === 'scheduled' && (
            <div>
              <div className="mb-2 text-body-sm-strong text-text-secondary">
                Launch date <span className="text-danger">*</span>
              </div>
              <DatePicker
                ariaLabel="Launch date"
                value={draft.timeline.launchOn?.slice(0, 10) ?? ''}
                onChange={(v) => setTimeline({ launchOn: v ? `${v}T09:00:00.000Z` : undefined })}
              />
            </div>
          )}
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <Select
            label="Repeat"
            required
            helperText="A recurring review re-asks the same question on this rhythm."
            options={(Object.keys(INTERVAL_LABEL) as RecurrenceInterval[]).map((v) => ({
              value: v,
              label: INTERVAL_LABEL[v],
            }))}
            value={draft.timeline.interval}
            onChange={(v) => setTimeline({ interval: v as RecurrenceInterval })}
          />
          <Select
            label="Reviewers Get"
            required
            placeholder="Select duration"
            helperText="After this, the “nobody reviewed it” rule takes over."
            options={DURATION_OPTIONS}
            value={draft.timeline.reviewDurationDays ? String(draft.timeline.reviewDurationDays) : ''}
            onChange={(v) => setTimeline({ reviewDurationDays: Number(v) })}
          />
        </div>

        {draft.timeline.interval !== 'one-time' && (
          <div className="max-w-sm">
            <div className="mb-2 text-body-sm-strong text-text-secondary">Stop Repeating After</div>
            <DatePicker
              ariaLabel="Recurrence end date"
              value={draft.timeline.recurrenceEndOn?.slice(0, 10) ?? ''}
              onChange={(v) => setTimeline({ recurrenceEndOn: v ? `${v}T23:59:00.000Z` : undefined })}
            />
            <p className="mt-1.5 text-caption text-text-secondary">
              Leave empty to keep repeating until someone stops it.
            </p>
          </div>
        )}

        <div className="max-w-sm">
          <ToggleRow
            label="Let Reviewers Ask for More Time"
            tip="A reviewer can extend their own deadline once. Useful for large reviews; it also makes the end date a soft one."
            checked={draft.timeline.allowReviewersToExtend}
            onChange={(v) => setTimeline({ allowReviewersToExtend: v })}
          />
        </div>
      </div>
    </>
  );
}

// ---- 5. Preview --------------------------------------------------------

export function SummaryRow({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1 border-b border-border py-3 last:border-0">
      <span className="w-44 shrink-0 text-body-sm text-text-secondary">{label}</span>
      <span className="min-w-0 flex-1 text-body-sm text-text-primary">{children}</span>
    </div>
  );
}

export function PreviewStep({ draft, gaps, onGoToStep }: { draft: Certification; gaps: string[]; onGoToStep: (i: number) => void }) {
  const apps = listApps().filter((a) => draft.applicationIds.includes(a.id));
  const users = listUserIdentities().filter((u) => draft.userIds.includes(u.id));
  const teams = listGovernanceTeamRows().filter((t) => draft.reviewers.governanceTeamIds.includes(t.id));

  const owner = draft.type === 'entitlement-owner';
  // The reviews whose reviewers come from the data: managers, application owners, role owners.
  const typed = draft.type === 'user-manager' || draft.type === 'application-owner' || draft.type === 'role-owner' || draft.type === 'orphan-account';
  if (typed) return <TypedPreview draft={draft} gaps={gaps} onGoToStep={onGoToStep} />;
  const ownerScope = owner ? ownerAssignments(draft) : null;
  const fallback = owner && draft.fallbackReviewerId ? listUserIdentities().find((u) => u.id === draft.fallbackReviewerId) : undefined;
  const inUse = ownerScope
    ? new Set([
        ...ownerScope.assignments.flatMap((a) => a.entitlements.map((e) => e.entitlement.id)),
        ...ownerScope.unowned.map((e) => e.entitlement.id),
      ]).size
    : 0;
  const reviewers = [
    draft.reviewers.manager && 'each user’s manager',
    draft.reviewers.entitlementOwners && 'entitlement owners',
    draft.reviewers.governanceTeams && (teams.length ? teams.map((t) => t.name).join(', ') : 'a governance team'),
  ].filter(Boolean) as string[];

  return (
    <>
      <StepHeading
        step={5}
        title="Preview and Launch"
        description="A summary of the review scope, reviewers, outcomes and timeline before launch."
      />

      <div className="max-w-3xl space-y-5">
        {gaps.length > 0 && (
          // Names what is missing and takes you there — a preview that only says
          // "incomplete" leaves the reader hunting through four steps.
          <Card padding="lg">
            <div className="text-body-strong text-text-primary">Not Ready to Launch</div>
            <p className="mt-1 text-body-sm text-text-secondary">
              Still needed: {gaps.join(', ')}.
            </p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => onGoToStep(0)}>
                Back to the Start
              </Button>
            </div>
          </Card>
        )}

        <Card title="Review Scope" icon={<Assignment />} padding="none">
          <div>
            <SummaryRow label="Name">{draft.name || <span className="text-text-tertiary">Not Named Yet</span>}</SummaryRow>
            <SummaryRow label="Applications">
              {apps.length ? apps.map((a) => a.name).join(', ') : <span className="text-text-tertiary">None Chosen</span>}
            </SummaryRow>
            {ownerScope ? (
              <SummaryRow label="Entitlements">
                {inUse ? `${inUse} in use` : <span className="text-text-tertiary">None in Use</span>}
              </SummaryRow>
            ) : (
              <SummaryRow label="Users">
                {users.length ? `${users.length} user${users.length === 1 ? '' : 's'}` : <span className="text-text-tertiary">None Chosen</span>}
              </SummaryRow>
            )}
          </div>
        </Card>

        <Card title="Reviewers and Outcomes" icon={<Groups />} padding="none">
          <div>
            {ownerScope ? (
              <>
                <SummaryRow label="Reviewers">
                  {`${ownerScope.assignments.filter((a) => !a.fallback).length} entitlement owners`}
                </SummaryRow>
                {ownerScope.unowned.length > 0 && (
                  <SummaryRow label="Unowned Entitlements">
                    {fallback ? `Reviewed by ${fallback.name}` : <span className="text-text-tertiary">No Reviewer Chosen</span>}
                  </SummaryRow>
                )}
              </>
            ) : (
              <SummaryRow label="Reviewers">
                {reviewers.length ? reviewers.join(' and ') : <span className="text-text-tertiary">Nobody Chosen</span>}
              </SummaryRow>
            )}
            <SummaryRow label="If Rejected">{OUTCOME_LABEL[draft.outcome.rejection]}</SummaryRow>
            <SummaryRow label="If Not Reviewed">{OUTCOME_LABEL[draft.outcome.noReview]}</SummaryRow>
            <SummaryRow label="Reviewer Options">
              {[
                draft.outcome.conditionalCertification && 'conditional decisions',
                draft.outcome.bulkAction && 'bulk decisions',
              ].filter(Boolean).join(', ') || <span className="text-text-tertiary">Keep or Remove Only</span>}
            </SummaryRow>
          </div>
        </Card>

        <Card title="Timeline" icon={<WatchLater />} padding="none">
          <div>
            <SummaryRow label="Launches">
              {draft.timeline.launchType === 'manual'
                ? 'When you launch it'
                : draft.timeline.launchOn
                  ? formatDate(draft.timeline.launchOn)
                  : <span className="text-text-tertiary">No Date Chosen</span>}
            </SummaryRow>
            <SummaryRow label="Repeats">{INTERVAL_LABEL[draft.timeline.interval]}</SummaryRow>
            <SummaryRow label="Reviewers Get">
              {draft.timeline.reviewDurationDays
                ? `${draft.timeline.reviewDurationDays} days`
                : <span className="text-text-tertiary">Not Chosen</span>}
            </SummaryRow>
            {draft.timeline.recurrenceEndOn && (
              <SummaryRow label="Stops Repeating">{formatDate(draft.timeline.recurrenceEndOn)}</SummaryRow>
            )}
            <SummaryRow label="Status">
              {CERT_STATUS_META[draft.status].label}
            </SummaryRow>
          </div>
        </Card>
      </div>
    </>
  );
}
