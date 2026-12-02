'use client';

/**
 * Campaign Analysis: how a launched or completed access certification is going, for the admin who
 * runs it. Progress first (time left, completion, reviewers), then where the decisions landed, then
 * each reviewer's progress with their items one click away. One page for every review type: the
 * items come from `campaign-review`, which reads every type into one shape.
 */
import * as React from 'react';
import { useRouter } from 'next/navigation';
import BarChartIcon from '@mui/icons-material/BarChart';
import DownloadOutlined from '@mui/icons-material/DownloadOutlined';
import FactCheck from '@mui/icons-material/FactCheck';
import FactCheckOutlined from '@mui/icons-material/FactCheckOutlined';
import Groups from '@mui/icons-material/Groups';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PieChart from '@mui/icons-material/PieChart';
import PersonOutline from '@mui/icons-material/PersonOutline';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import SettingsOutlined from '@mui/icons-material/SettingsOutlined';
import TaskAltOutlined from '@mui/icons-material/TaskAltOutlined';
import {
  ViewDetailsButton,
  Avatar,
  BarChart,
  Button,
  Card,
  DataTable,
  DonutChart,
  Drawer,
  IdentityCell,
  InfoRow,
  InfoRowGroup,
  Input,
  Meter,
  SegmentedControl,
  StatTile,
  StatusChip,
  type Column,
  type StatusIntent,
} from '@ds/components';
import { DetailShell, infoIcon } from '@/components/product/directory';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { getUserIdentity } from '@/data/directory';
import { listApps } from '@/data/catalog';
import { INTERVAL_LABEL, OUTCOME_LABEL, TYPE_LABEL, type Certification } from '@/data/certifications';
import { campaignDueOn, campaignItems, campaignReviewers, rolesOf, type CampaignItem, type CampaignReviewer } from '@/data/campaign-review';
import type { OwnerDecision } from '@/data/entitlement-owner-review';
import { CERT_STATUS_META, formatDate, formatDateTime } from './certification-labels';
import { DecisionChip, DECISION_LABEL } from './ReviewParts';

const DAY = 86400000;

/** The colour of each decision in a chart: the same tones as its chip. */
const DECISION_COLOR: Record<OwnerDecision, string> = {
  approve: 'var(--ds-color-status-success-fill)',
  conditional: 'var(--ds-color-status-warning-fill)',
  reject: 'var(--ds-color-status-danger-fill)',
  reassign: 'var(--ds-color-status-info-fill)',
  delete: 'var(--ds-color-status-danger-fill)',
  link: 'var(--ds-color-status-success-fill)',
  ignore: 'var(--ds-color-border-strong)',
};

/** Which decisions a type offers, in the order a chart lists them. */
export const decisionsFor = (c: Certification): OwnerDecision[] =>
  c.type === 'orphan-account' ? ['delete', 'link', 'ignore'] : ['approve', 'reject', 'reassign'];

/** Settled: decided, or an entitlement whose account was rejected and took it with it. */
function settled(items: CampaignItem[]) {
  const rejected = new Set(items.filter((i) => i.accessType === 'Account' && i.decision === 'reject').map((i) => i.id));
  return (i: CampaignItem) => Boolean(i.decision) || Boolean(i.parentId && rejected.has(i.parentId));
}

export function reviewerStatus(r: CampaignReviewer): { label: string; intent: StatusIntent } {
  if (r.locked) return { label: 'Locked', intent: 'success' };
  if (r.decided === 0) return { label: 'Not Started', intent: 'neutral' };
  if (r.decided === r.items.length) return { label: 'Reviewed', intent: 'info' };
  return { label: 'In Progress', intent: 'warning' };
}

/** Who reviews, in the words of each type. */
const REVIEWER_TYPE: Record<Certification['type'], string> = {
  'user-manager': 'Manager',
  'entitlement-owner': 'Entitlement Owner',
  'application-owner': 'Application Owner',
  'role-owner': 'Role Owner',
  'orphan-account': 'Named Reviewer',
  custom: 'Manager',
};

function DecisionBars({ items, decisions }: { items: CampaignItem[]; decisions: OwnerDecision[] }) {
  return (
    <BarChart
      ariaLabel="Decision breakdown"
      bars={decisions.map((d) => ({ label: DECISION_LABEL[d], value: items.filter((i) => i.decision === d).length, color: DECISION_COLOR[d] }))}
    />
  );
}

function downloadReport(c: Certification, items: CampaignItem[]) {
  const head = ['Reviewer', 'User Identity', 'Email', 'Access Item', 'Type', 'Application', 'Decision', 'Decided At', 'Comment'];
  const cell = (v: string) => `"${v.replace(/"/g, '""')}"`;
  const lines = items.map((i) =>
    [i.reviewerName, i.subjectName, i.subjectEmail ?? '', i.accessName, i.accessType, i.applicationName ?? '', i.decision ? DECISION_LABEL[i.decision] : 'Pending', i.decidedAt ? formatDateTime(i.decidedAt) : '', i.comment ?? '']
      .map(cell)
      .join(','),
  );
  const url = URL.createObjectURL(new Blob([[head.join(','), ...lines].join('\n')], { type: 'text/csv' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = `${c.name.replace(/[^\w]+/g, '-').toLowerCase()}.csv`;
  a.click();
  URL.revokeObjectURL(url);
}

export function CampaignAnalysis({ campaign: c }: { campaign: Certification }) {
  const router = useRouter();
  const [config, setConfig] = React.useState(false);
  const [openId, setOpenId] = React.useState<string | null>(null);
  const [reviewerQuery, setReviewerQuery] = React.useState('');
  const items = React.useMemo(() => campaignItems(c), [c]);
  const reviewers = React.useMemo(() => campaignReviewers(c), [c]);
  const isSettled = settled(items);
  const done = items.filter(isSettled).length;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  const due = campaignDueOn(c);
  const daysLeft = Math.max(0, Math.ceil((Date.parse(due) - Date.now()) / DAY));
  const completed = c.status === 'completed';
  const locked = reviewers.filter((r) => r.locked).length;
  const open = reviewers.find((r) => r.id === openId) ?? null;
  const rq = reviewerQuery.trim().toLowerCase();
  const shownReviewers = reviewers.filter((r) => !rq || r.name.toLowerCase().includes(rq) || r.email.toLowerCase().includes(rq));

  const columns: Column<CampaignReviewer>[] = [
    { id: 'name', header: 'Reviewer', width: '34%', sortable: true, value: (r) => r.name, render: (r) => <IdentityCell name={r.name} email={r.email} /> },
    {
      id: 'progress',
      header: 'Progress',
      sortable: true,
      value: (r) => (r.items.length ? r.decided / r.items.length : 0),
      render: (r) => (
        <div className="flex items-center gap-3">
          <div className="min-w-0 flex-1">
            <Meter value={r.decided} max={r.items.length || 1} tone={r.decided === r.items.length ? 'success' : 'brand'} size="sm" />
          </div>
          <span className="w-16 shrink-0 text-right text-body-sm tabular-nums text-text-secondary">
            {r.decided}/{r.items.length}
          </span>
        </div>
      ),
    },
    {
      id: 'status',
      header: 'Status',
      width: 140,
      sortable: true,
      value: (r) => reviewerStatus(r).label,
      render: (r) => <StatusChip {...reviewerStatus(r)} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 88,
      render: (r) => (
        <ViewDetailsButton label={`View details for ${r.name}`} onClick={() => setOpenId(r.id)} />
      ),
    },
  ];

  return (
    <DetailShell
      avatar={<Avatar name={c.name} size="md" kind="entity" />}
      title={c.name}
      chips={
        <>
          <StatusChip intent={CERT_STATUS_META[c.status].intent} label={CERT_STATUS_META[c.status].label} />
          <StatusChip intent="neutral" dot={false} label={TYPE_LABEL[c.type]} />
        </>
      }
      description={
        // The same fact line as the access certification report header: a quiet lead and its
        // value, dot-separated; the configuration opens from the end of the line.
        <span className="flex flex-wrap items-center gap-y-1 text-body-sm">
          {[
            { lead: 'Launched', value: formatDate(c.createdOn) },
            { lead: 'Due', value: formatDate(due) },
            { lead: 'Launch', value: c.timeline.launchType === 'manual' ? 'Manual' : 'Scheduled' },
            { lead: 'Recurrence', value: INTERVAL_LABEL[c.timeline.interval] },
          ].map((f) => (
            <React.Fragment key={f.lead}>
              <span className="whitespace-nowrap">
                <span className="text-text-tertiary">{f.lead}</span> <span className="text-text-primary">{f.value}</span>
              </span>
              <span aria-hidden className="mx-2.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle" />
            </React.Fragment>
          ))}
          <button
            type="button"
            onClick={() => setConfig(true)}
            className="whitespace-nowrap rounded-sm text-body-sm-medium text-text-link hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            Configuration Details
          </button>
        </span>
      }
      actions={
        <>
          <Button variant="secondary" startIcon={<DownloadOutlined />} onClick={() => downloadReport(c, items)}>
            Download Report
          </Button>
          {completed && (
            <Button startIcon={<TaskAltOutlined />} onClick={() => router.push(`/iga/certifications/${c.id}/outcome`)}>
              Campaign Outcome
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-6">
        {/* Where the campaign stands, then how its items split: the summary takes the width, the donut sits beside it. */}
        <div className="grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card title="Progress Summary" icon={<BarChartIcon />}>
            <div className="grid gap-4 sm:grid-cols-2">
              <StatTile
                label="Time Remaining"
                value={completed ? 'Ended' : `${daysLeft} day${daysLeft === 1 ? '' : 's'}`}
                tone={completed ? 'success' : daysLeft <= 2 ? 'danger' : 'brand'}
                icon={<HourglassEmptyOutlined />}
                hint={`Due ${formatDate(due)}`}
              />
              <StatTile label="Completion" value={`${pct}%`} tone="info" icon={<FactCheckOutlined />} hint={`${done} of ${items.length} items decided`} />
              <StatTile label="Reviewers" value={reviewers.length} tone="brand" icon={<PersonOutline />} hint={REVIEWER_TYPE[c.type]} />
              <StatTile label="Locked Reviewers" value={`${locked}/${reviewers.length}`} tone="success" icon={<LockOutlined />} hint="Submitted their decisions" />
            </div>
          </Card>
          <Card title="Campaign Insights" icon={<PieChart />}>
            <div className="flex h-full items-center justify-center py-2">
              <DonutChart
                ariaLabel="Decided and pending items"
                size={168}
                legendPlacement="bottom"
                centerValue={String(items.length)}
                centerLabel="Total Items"
                segments={[
                  { label: 'Decided', value: done, color: 'var(--ds-color-status-success-fill)' },
                  { label: 'Pending', value: items.length - done, color: 'var(--ds-color-status-warning-fill)' },
                ]}
              />
            </div>
          </Card>
        </div>

        <section>
          <h2 className="text-h5 text-text-primary">Reviewer Performance ({reviewers.length})</h2>
          <div className="mt-3 w-full max-w-sm">
            <Input
              size="sm"
              placeholder="Search reviewers e.g. Catherine Brown"
              value={reviewerQuery}
              onChange={(e) => setReviewerQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              aria-label="Search reviewers"
            />
          </div>
          <div className="mt-3">
            <DataTable
              layout="fixed"
              columns={columns}
              rows={shownReviewers}
              paginated={shownReviewers.length > 10}
              onRowClick={(r) => setOpenId(r.id)}
              emptyTitle={reviewers.length ? 'No Matching Reviewers' : 'No Reviewers'}
              emptyMessage={reviewers.length ? 'Try a different search.' : "Nothing in this campaign's scope has a reviewer."}
            />
          </div>
        </section>
      </div>

      {config && <ConfigurationDrawer campaign={c} onClose={() => setConfig(false)} />}
      {open && <ReviewerDrawer campaign={c} reviewer={open} onClose={() => setOpenId(null)} />}
    </DetailShell>
  );
}

// ---- Configuration -----------------------------------------------------------

function ConfigurationDrawer({ campaign: c, onClose }: { campaign: Certification; onClose: () => void }) {
  const [tab, setTab] = React.useState<'schedule' | 'certifiers'>('schedule');
  const person = (id?: string) => (id ? getUserIdentity(id)?.name ?? id : '—');
  const orphan = c.type === 'orphan-account';
  const apps = listApps().filter((a) => c.applicationIds.includes(a.id));
  return (
    <Drawer open onClose={onClose} width={560} icon={<SettingsOutlined />} title="Configuration Details" subtitle={c.name}>
      <div className="space-y-5">
        <SegmentedControl
          variant="compact"
          ariaLabel="Configuration section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'schedule', label: 'Schedule' },
            { value: 'certifiers', label: 'Certifiers' },
          ]}
        />
        {/* In a box, as details are everywhere in a drawer: the rows read as one record, not loose lines. */}
        <div className="rounded-lg border border-border px-4">
        {tab === 'schedule' ? (
          <InfoRowGroup>
            <InfoRow icon={infoIcon.trigger} label="Launch Type" value={c.timeline.launchType === 'manual' ? 'Manual' : 'Scheduled'} />
            <InfoRow icon={infoIcon.cadence} label="Interval" value={INTERVAL_LABEL[c.timeline.interval]} />
            <InfoRow icon={infoIcon.started} label="Launched On" value={formatDateTime(c.createdOn)} />
            <InfoRow icon={infoIcon.duration} label="Review Duration" value={`${c.timeline.reviewDurationDays} days`} />
            <InfoRow icon={infoIcon.completed} label="Due On" value={formatDate(campaignDueOn(c))} />
            <InfoRow icon={infoIcon.status} label="Reviewers Can Extend" value={c.timeline.allowReviewersToExtend ? 'Yes' : 'No'} />
            {c.timeline.recurrenceEndOn && <InfoRow icon={infoIcon.completed} label="Recurrence Ends" value={formatDate(c.timeline.recurrenceEndOn)} />}
          </InfoRowGroup>
        ) : (
          <InfoRowGroup>
            <InfoRow icon={infoIcon.reviewer} label="Reviewer Type" value={REVIEWER_TYPE[c.type]} />
            {orphan && <InfoRow icon={infoIcon.person} label="Reviewer" value={person(c.orphanReviewerId)} />}
            {c.fallbackReviewerId && (
              <InfoRow
                icon={infoIcon.person}
                label={c.type === 'application-owner' ? 'Reviewer Without an Owner' : 'Reviewer for Unowned'}
                value={person(c.fallbackReviewerId)}
              />
            )}
            {c.type === 'role-owner' ? (
              <InfoRow icon={infoIcon.technicalRole} label="Roles" value={rolesOf(c.roleIds ?? []).map((r) => r.name).join(', ') || '—'} />
            ) : (
              <InfoRow icon={infoIcon.application} label="Applications" value={apps.length ? apps.map((a) => a.name).join(', ') : 'All Applications'} />
            )}
            {orphan ? (
              <InfoRow icon={infoIcon.outcome} label="Decisions" value="Delete, Link to User Identity or Ignore" />
            ) : (
              <>
                <InfoRow icon={infoIcon.steps} label="Bulk Action" value={c.outcome.bulkAction ? 'Allowed' : 'Not Allowed'} />
                <InfoRow icon={infoIcon.outcome} label="If Rejected" value={OUTCOME_LABEL[c.outcome.rejection]} />
                <InfoRow icon={infoIcon.duration} label="If No Response" value={OUTCOME_LABEL[c.outcome.noReview]} />
                <InfoRow icon={infoIcon.baseline} label="Conditional Certification" value={c.outcome.conditionalCertification ? 'Enabled' : 'Disabled'} />
              </>
            )}
          </InfoRowGroup>
        )}
        </div>
      </div>
    </Drawer>
  );
}

// ---- One reviewer ------------------------------------------------------------

function ReviewerDrawer({ campaign: c, reviewer: r, onClose }: { campaign: Certification; reviewer: CampaignReviewer; onClose: () => void }) {
  const isSettled = settled(r.items);
  const done = r.items.filter(isSettled).length;
  const roleReview = c.type === 'role-owner';
  const [query, setQuery] = React.useState('');
  const q = query.trim().toLowerCase();
  // By the person, the access item or the application: whatever the reader remembers.
  const shownItems = r.items.filter((i) => !q || [i.subjectName, i.subjectEmail, i.accessName, i.applicationName].some((v) => v?.toLowerCase().includes(q)));
  const columns: Column<CampaignItem>[] = [
    {
      id: 'subject',
      header: c.type === 'orphan-account' ? 'Account' : 'User Identity',
      width: '24%',
      sortable: true,
      value: (i) => i.subjectName,
      render: (i) => <IdentityCell name={i.subjectName} email={i.subjectEmail} />,
    },
    {
      id: 'access',
      header: 'Access Item',
      width: '24%',
      sortable: true,
      value: (i) => i.accessName,
      render: (i) => <span className="block truncate text-text-primary">{i.accessName}</span>,
    },
    {
      id: 'type',
      header: 'Type',
      width: 140,
      value: (i) => i.accessType,
      render: (i) => <StatusChip intent="neutral" dot={false} label={i.accessType} />,
    },
    ...(roleReview
      ? []
      : [
          {
            id: 'app',
            header: 'Application',
            width: 140,
            value: (i: CampaignItem) => i.applicationName ?? '',
            render: (i: CampaignItem) =>
              i.applicationId && i.applicationName ? <ApplicationCell id={i.applicationId} name={i.applicationName} /> : <span className="text-text-disabled">—</span>,
          },
        ]),
    {
      id: 'decision',
      header: 'Decision',
      width: 130,
      value: (i) => (i.decision ? DECISION_LABEL[i.decision] : ''),
      render: (i) => <DecisionChip decision={i.decision} />,
    },
    {
      id: 'comment',
      header: 'Justification',
      value: (i) => i.comment ?? '',
      render: (i) => (i.comment ? <span className="block truncate text-text-secondary" title={i.comment}>{i.comment}</span> : <span className="text-text-disabled">—</span>),
    },
  ];
  return (
    <Drawer open onClose={onClose} width={1040} icon={<PersonOutline />} title={r.name} subtitle={r.email}>
      <div className="space-y-5">
        <div className="grid gap-5 lg:grid-cols-2">
          <Card title="Decision Breakdown" icon={<BarChartIcon />}>
            <DecisionBars items={r.items} decisions={decisionsFor(c)} />
          </Card>
          <Card title="Progress Summary" icon={<PieChart />}>
            <DonutChart
              ariaLabel="Decided and pending items"
              size={140}
              legendPlacement="right"
              centerValue={`${r.items.length ? Math.round((done / r.items.length) * 100) : 0}%`}
              centerLabel="Decided"
              segments={[
                { label: 'Decided', value: done, color: 'var(--ds-color-status-success-fill)' },
                { label: 'Pending', value: r.items.length - done, color: 'var(--ds-color-status-warning-fill)' },
              ]}
            />
          </Card>
        </div>
        {/* A table, not a card around one: the table already has its own frame. */}
        <section>
          <h3 className="text-h5 text-text-primary">Review Items ({r.items.length})</h3>
          <div className="mb-3 mt-3 w-full max-w-sm">
            <Input
              size="sm"
              placeholder="Search by user identity, access item or application e.g. Okta"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              aria-label="Search review items"
            />
          </div>
          <DataTable
            layout="fixed"
            columns={columns}
            rows={shownItems}
            paginated
            emptyTitle={r.items.length ? 'No Matching Items' : 'No Items'}
            emptyMessage={r.items.length ? 'Try a different search.' : 'This reviewer has nothing to review.'}
          />
        </section>
      </div>
    </Drawer>
  );
}
