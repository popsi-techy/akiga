'use client';

/**
 * The step-2 screens of the reviews whose reviewers come from the data, and their preview: a User
 * Manager Review (each manager), an Application Owner Review (each application's owner), a Role
 * Owner Review (each role's owner) and an Orphan Account Review (one named reviewer).
 */
import * as React from 'react';
import AddIcon from '@mui/icons-material/Add';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import Assignment from '@mui/icons-material/Assignment';
import Groups from '@mui/icons-material/Groups';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import WatchLater from '@mui/icons-material/WatchLater';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  EmptyState,
  IdentityCell,
  InfoBanner,
  OverflowChips,
  PickerSlot,
  Select,
  StatusChip,
  type Column,
} from '@ds/components';
import { listApps } from '@/data/catalog';
import { applicationOwners, listBusinessRoleRows, listTechnicalRoleRows, getUserIdentity } from '@/data/directory';
import { INTERVAL_LABEL, OUTCOME_LABEL, type Certification } from '@/data/certifications';
import {
  orphanAccountsInScope,
  plannedReviewers,
  reviewerCandidates,
  rolesOf,
  unownedApplications,
  unownedRoles,
} from '@/data/campaign-review';
import { ApplicationAvatar } from '@/components/product/directory/appResources';
import { TableSelectDrawer } from '../automation/TableSelectDrawer';
import { CERT_STATUS_META, formatDate } from './certification-labels';
import { StepHeading, SummaryRow, type Patch } from './WizardSteps';

type Planned = ReturnType<typeof plannedReviewers>[number];

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The reviewers a review will ask, with the size of each queue. */
function ReviewersTable({ title, rows, empty }: { title: string; rows: Planned[]; empty: string }) {
  const columns: Column<Planned>[] = [
    { id: 'name', header: 'Reviewer', width: '45%', value: (r) => r.name, render: (r) => <IdentityCell name={r.name} email={r.email} /> },
    {
      id: 'subjects',
      header: 'User Identities',
      align: 'right',
      value: (r) => r.subjects,
      render: (r) => <span className="tabular-nums text-text-primary">{r.subjects}</span>,
    },
    {
      id: 'items',
      header: 'Items to Review',
      align: 'right',
      value: (r) => r.items,
      render: (r) => <span className="tabular-nums text-text-primary">{r.items}</span>,
    },
  ];
  return (
    <Card title={`${title} (${rows.length})`} icon={<Groups />} padding="none">
      <DataTable layout="fixed" columns={columns} rows={rows} paginated={rows.length > 10} emptyTitle={`No ${title}`} emptyMessage={empty} />
    </Card>
  );
}

function NeedsApplications({ icon }: { icon: React.ReactNode }) {
  return (
    <div className="max-w-3xl rounded-lg border border-border py-10">
      <EmptyState icon={icon} title="Select Applications First" description="The reviewers appear once the review covers at least one application." />
    </div>
  );
}

// ---- User Manager Review ---------------------------------------------------

export function ManagersStep({ draft }: { draft: Certification }) {
  const managers = plannedReviewers(draft);
  return (
    <>
      <StepHeading
        step={2}
        title="Managers"
        description="Each manager reviews the accounts and entitlements of their direct reports. Managers are taken from each user identity."
      />
      {draft.applicationIds.length === 0 ? (
        <NeedsApplications icon={<Groups />} />
      ) : (
        <div className="max-w-3xl space-y-5">
          <p className="text-body-sm text-text-secondary">
            {plural(managers.reduce((n, m) => n + m.subjects, 0), 'user identity', 'user identities')} with access in these applications, reviewed by{' '}
            {plural(managers.length, 'manager')}.
          </p>
          <ReviewersTable title="Managers" rows={managers} empty="Nobody with access in these applications has a manager." />
        </div>
      )}
    </>
  );
}

// ---- Application Owner Review ----------------------------------------------

export function ApplicationOwnersStep({ draft, patch }: { draft: Certification; patch: Patch }) {
  const apps = listApps().filter((a) => draft.applicationIds.includes(a.id));
  const unowned = unownedApplications(draft);
  const planned = plannedReviewers(draft);
  const people = reviewerCandidates();
  const rows = apps.map((a) => {
    const owner = applicationOwners(a.id)[0];
    const reviewerId = owner?.id ?? draft.fallbackReviewerId;
    return { id: a.id, name: a.name, owner, reviewer: reviewerId ? getUserIdentity(reviewerId) : undefined };
  });
  const columns: Column<(typeof rows)[number]>[] = [
    {
      id: 'app',
      header: 'Application',
      width: '40%',
      value: (r) => r.name,
      render: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <ApplicationAvatar id={r.id} name={r.name} />
          <span className="truncate text-body-sm-strong text-text-primary">{r.name}</span>
        </div>
      ),
    },
    {
      id: 'owner',
      header: 'Reviewer',
      value: (r) => r.reviewer?.name ?? '',
      render: (r) =>
        r.reviewer ? (
          <div className="flex min-w-0 items-center gap-2">
            <IdentityCell name={r.reviewer.name} email={r.reviewer.email} />
            {!r.owner && <StatusChip intent="warning" dot={false} label="No Owner" />}
          </div>
        ) : (
          <StatusChip intent="warning" dot={false} label="No Owner" />
        ),
    },
  ];
  return (
    <>
      <StepHeading
        step={2}
        title="Application Owners"
        description="Each owner reviews every account and entitlement in the applications they own. Owners are taken from each application."
      />
      {apps.length === 0 ? (
        <NeedsApplications icon={<Groups />} />
      ) : (
        <div className="max-w-3xl space-y-5">
          <p className="text-body-sm text-text-secondary">
            {plural(apps.length, 'application')}, reviewed by {plural(planned.length, 'reviewer')}, with{' '}
            {plural(planned.reduce((n, r) => n + r.items, 0), 'item')} to review.
          </p>
          {unowned.length > 0 && (
            <div className="space-y-3 rounded-lg border border-border p-4">
              <InfoBanner
                tone="warning"
                title={`No Owner (${unowned.length})`}
                description={`${apps.filter((a) => unowned.includes(a.id)).map((a) => a.name).join(', ')}. Choose who reviews these, or their access goes unreviewed.`}
              />
              <div className="max-w-sm">
                <Select
                  label="Reviewer for Applications Without an Owner"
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
          <Card title={`Applications (${rows.length})`} icon={<Assignment />} padding="none">
            <DataTable layout="fixed" columns={columns} rows={rows} emptyTitle="No Applications" emptyMessage="Select applications in step 1." />
          </Card>
        </div>
      )}
    </>
  );
}

// ---- Role Owner Review -----------------------------------------------------

export function RolesStep({ draft, patch }: { draft: Certification; patch: Patch }) {
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const roles = rolesOf(draft.roleIds ?? []);
  const unowned = unownedRoles(draft);
  const catalogue = [
    ...listTechnicalRoleRows().map((r) => ({ ...r, kind: 'Technical Role' })),
    ...listBusinessRoleRows().map((r) => ({ ...r, kind: 'Business Role' })),
  ];
  const rows = roles.map((r) => ({ ...r, owner: r.ownerIds[0] ? getUserIdentity(r.ownerIds[0]) : undefined }));
  const columns: Column<(typeof rows)[number]>[] = [
    {
      id: 'role',
      header: 'Role',
      width: '34%',
      value: (r) => r.name,
      render: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <Avatar name={r.name} size="s" kind="entity" />
          <span className="truncate text-body-sm-strong text-text-primary">{r.name}</span>
        </div>
      ),
    },
    { id: 'kind', header: 'Type', width: 150, value: (r) => r.kind, render: (r) => <StatusChip intent="neutral" dot={false} label={r.kind} /> },
    {
      id: 'owner',
      header: 'Owner',
      value: (r) => r.owner?.name ?? '',
      render: (r) => (r.owner ? <IdentityCell name={r.owner.name} email={r.owner.email} /> : <StatusChip intent="warning" dot={false} label="No Owner" />),
    },
    {
      id: 'members',
      header: 'Members',
      width: 120,
      align: 'right',
      value: (r) => r.members.length,
      render: (r) => <span className="tabular-nums text-text-primary">{r.members.length}</span>,
    },
  ];
  return (
    <>
      <StepHeading step={2} title="Roles" description="Each role owner reviews who should remain a member of the roles they own." />
      <div className="max-w-3xl space-y-5">
        <PickerSlot
          icon={<AccountTreeOutlined />}
          title={roles.length === 0 ? 'No Roles Chosen' : `${plural(roles.length, 'role')} selected`}
          hint={roles.length === 0 ? 'Technical and business roles whose members are reviewed.' : 'Edit which roles this review covers.'}
          summary={roles.length > 0 ? <OverflowChips items={roles} max={1} /> : undefined}
          {...(roles.length === 0
            ? {
                action: (
                  <Button variant="secondary" startIcon={<AddIcon />} onClick={() => setPickerOpen(true)}>
                    Add Roles
                  </Button>
                ),
              }
            : { onEdit: () => setPickerOpen(true), editLabel: 'Edit roles' })}
        />
        {unowned.length > 0 && (
          <InfoBanner
            tone="warning"
            title={`No Owner (${unowned.length})`}
            description={`${unowned.map((r) => r.name).join(', ')}. Nobody reviews their members until an owner is set on the role.`}
          />
        )}
        {roles.length > 0 && (
          <Card title={`Roles (${roles.length})`} icon={<Assignment />} padding="none">
            <DataTable layout="fixed" columns={columns} rows={rows} emptyTitle="No Roles" emptyMessage="Add the roles to review." />
          </Card>
        )}
      </div>
      <TableSelectDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add Roles"
        subtitle="The review covers the members of the selected roles."
        icon={<AccountTreeOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Role"
        entity="role"
        rows={catalogue.map((r) => ({ id: r.id, name: r.name, description: r.description, risk: r.risk }))}
        views={[
          { id: 'technical', label: 'Technical Roles', rows: catalogue.filter((r) => r.kind === 'Technical Role').map((r) => ({ id: r.id, name: r.name, description: r.description, risk: r.risk })) },
          { id: 'business', label: 'Business Roles', rows: catalogue.filter((r) => r.kind === 'Business Role').map((r) => ({ id: r.id, name: r.name, description: r.description, risk: r.risk })) },
        ]}
        selectedIds={draft.roleIds ?? []}
        onApply={(ids) => patch({ roleIds: ids })}
      />
    </>
  );
}

// ---- Orphan Account Review -------------------------------------------------

export function OrphanReviewerStep({ draft, patch }: { draft: Certification; patch: Patch }) {
  const orphans = orphanAccountsInScope(draft);
  const people = reviewerCandidates();
  const apps = new Set(orphans.map((a) => a.applicationName));
  return (
    <>
      <StepHeading
        step={2}
        title="Reviewer Configuration"
        description="The reviewer who decides what happens to each account that is not linked to a user identity."
      />
      <div className="max-w-3xl space-y-5">
        <InfoBanner
          tone={orphans.length ? 'info' : 'success'}
          description={
            orphans.length
              ? `${plural(orphans.length, 'orphan account')} in ${plural(apps.size, 'application')}. The reviewer deletes each one, links it to the user identity it belongs to, or ignores it.`
              : 'No orphan accounts in these applications today. The review still runs, and covers any that appear before launch.'
          }
        />
        <div className="max-w-sm">
          <Select
            label="Reviewer"
            required
            searchable
            placeholder="Select user identity"
            options={people.map((u) => ({ value: u.id, label: u.name, description: u.email, icon: <Avatar name={u.name} size="sm" kind="person" /> }))}
            value={draft.orphanReviewerId ?? ''}
            onChange={(v) => patch({ orphanReviewerId: v || undefined })}
          />
        </div>
      </div>
    </>
  );
}

// ---- Preview ---------------------------------------------------------------

const REVIEWER_NOUN: Partial<Record<Certification['type'], string>> = {
  'user-manager': 'manager',
  'application-owner': 'reviewer',
  'role-owner': 'role owner',
};

export function TypedPreview({ draft, gaps, onGoToStep }: { draft: Certification; gaps: string[]; onGoToStep: (i: number) => void }) {
  const apps = listApps().filter((a) => draft.applicationIds.includes(a.id));
  const planned = plannedReviewers(draft);
  const items = planned.reduce((n, r) => n + r.items, 0);
  const subjects = planned.reduce((n, r) => n + r.subjects, 0);
  const orphan = draft.type === 'orphan-account';
  const roles = draft.type === 'role-owner' ? rolesOf(draft.roleIds ?? []) : [];
  const reviewer = orphan && draft.orphanReviewerId ? getUserIdentity(draft.orphanReviewerId) : undefined;
  const fallback = draft.fallbackReviewerId ? getUserIdentity(draft.fallbackReviewerId) : undefined;
  const none = (text: string) => <span className="text-text-tertiary">{text}</span>;

  return (
    <>
      <StepHeading step={5} title="Preview and Launch" description="A summary of the review scope, reviewers, outcomes and timeline before launch." />
      <div className="max-w-3xl space-y-5">
        {gaps.length > 0 && (
          <Card padding="lg">
            <div className="text-body-strong text-text-primary">Not Ready to Launch</div>
            <p className="mt-1 text-body-sm text-text-secondary">Still needed: {gaps.join(', ')}.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="secondary" size="sm" onClick={() => onGoToStep(0)}>
                Back to the Start
              </Button>
            </div>
          </Card>
        )}

        <Card title="Review Scope" icon={<Assignment />} padding="none">
          <div>
            <SummaryRow label="Name">{draft.name || none('Not Named Yet')}</SummaryRow>
            {draft.type === 'role-owner' ? (
              <SummaryRow label="Roles">{roles.length ? roles.map((r) => r.name).join(', ') : none('None Chosen')}</SummaryRow>
            ) : (
              <SummaryRow label="Applications">
                {apps.length ? apps.map((a) => a.name).join(', ') : orphan ? 'All Applications' : none('None Chosen')}
              </SummaryRow>
            )}
            <SummaryRow label="To Review">
              {orphan
                ? plural(orphanAccountsInScope(draft).length, 'orphan account')
                : items
                  ? `${plural(items, 'item')} for ${plural(subjects, 'user identity', 'user identities')}`
                  : none('Nothing in Scope')}
            </SummaryRow>
          </div>
        </Card>

        <Card title={orphan ? 'Reviewer' : 'Reviewers and Outcomes'} icon={<Groups />} padding="none">
          <div>
            {orphan ? (
              <>
                <SummaryRow label="Reviewer">{reviewer?.name ?? none('No Reviewer Chosen')}</SummaryRow>
                <SummaryRow label="Decisions">Delete, Link to User Identity or Ignore, each with a justification</SummaryRow>
              </>
            ) : (
              <>
                <SummaryRow label="Reviewers">{planned.length ? plural(planned.length, REVIEWER_NOUN[draft.type] ?? 'reviewer') : none('Nobody in Scope')}</SummaryRow>
                {draft.type === 'application-owner' && unownedApplications(draft).length > 0 && (
                  <SummaryRow label="Applications Without an Owner">{fallback ? `Reviewed by ${fallback.name}` : none('No Reviewer Chosen')}</SummaryRow>
                )}
                <SummaryRow label="If Rejected">{OUTCOME_LABEL[draft.outcome.rejection]}</SummaryRow>
                <SummaryRow label="If Not Reviewed">{OUTCOME_LABEL[draft.outcome.noReview]}</SummaryRow>
                <SummaryRow label="Reviewer Options">
                  {[draft.outcome.conditionalCertification && 'conditional decisions', draft.outcome.bulkAction && 'bulk decisions']
                    .filter(Boolean)
                    .join(', ') || none('Keep or Remove Only')}
                </SummaryRow>
              </>
            )}
          </div>
        </Card>

        <Card title="Timeline" icon={<WatchLater />} padding="none">
          <div>
            <SummaryRow label="Launches">
              {draft.timeline.launchType === 'manual'
                ? 'When you launch it'
                : draft.timeline.launchOn
                  ? formatDate(draft.timeline.launchOn)
                  : none('No Date Chosen')}
            </SummaryRow>
            <SummaryRow label="Repeats">{INTERVAL_LABEL[draft.timeline.interval]}</SummaryRow>
            <SummaryRow label="Reviewers Get">{draft.timeline.reviewDurationDays ? `${draft.timeline.reviewDurationDays} days` : none('Not Chosen')}</SummaryRow>
            <SummaryRow label="Status">{CERT_STATUS_META[draft.status].label}</SummaryRow>
          </div>
        </Card>
      </div>
    </>
  );
}

export const ORPHAN_ICON = <LinkOffOutlined />;
