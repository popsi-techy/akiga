'use client';

/**
 * Campaign Outcome: what a completed campaign changed. Every item that was not simply kept, what
 * was done about it (removed, suspended, deleted, linked, ignored), and whether that went through.
 * The auditor's question after a review is "and then what happened?"; this page answers it.
 */
import * as React from 'react';
import FactCheck from '@mui/icons-material/FactCheck';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import HourglassEmptyOutlined from '@mui/icons-material/HourglassEmptyOutlined';
import RemoveCircleOutline from '@mui/icons-material/RemoveCircleOutline';
import { Avatar, Card, DataTable, IdentityCell, StatTile, StatusChip, type Column, type StatusIntent } from '@ds/components';
import { DetailShell } from '@/components/product/directory';
import { ApplicationCell } from '@/components/product/directory/appResources';
import { TYPE_LABEL, type Certification, type OutcomeAction } from '@/data/certifications';
import { campaignDueOn, campaignItems, type CampaignItem } from '@/data/campaign-review';
import { formatDate, formatDateTime } from './certification-labels';
import { seedOf } from '@/lib/seed';

const ACTION_LABEL: Record<OutcomeAction, string> = { remove: 'Removed', keep: 'Kept', suspend: 'Suspended' };

interface OutcomeRow extends CampaignItem {
  action: string;
  intent: StatusIntent;
  failed: boolean;
  resolvedAt?: string;
}


/**
 * The remediation of each item. Prototype: whether a change went through is derived from the ids,
 * about one in ten fails (the connector refused it), and the rest resolve within a day of the due date.
 */
function outcomeRows(c: Certification): OutcomeRow[] {
  const due = Date.parse(campaignDueOn(c));
  return campaignItems(c).flatMap((i): OutcomeRow[] => {
    let action: string;
    let intent: StatusIntent;
    if (!i.decision) {
      if (i.parentId) return [];
      action = `Not Reviewed · ${ACTION_LABEL[c.outcome.noReview]}`;
      intent = c.outcome.noReview === 'keep' ? 'neutral' : 'warning';
    } else if (i.decision === 'reject') {
      action = ACTION_LABEL[c.outcome.rejection];
      intent = c.outcome.rejection === 'keep' ? 'neutral' : 'danger';
    } else if (i.decision === 'delete') {
      action = 'Deleted';
      intent = 'danger';
    } else if (i.decision === 'link') {
      action = 'Linked';
      intent = 'success';
    } else if (i.decision === 'ignore') {
      action = 'Ignored';
      intent = 'neutral';
    } else return [];
    const h = seedOf(`${c.id}:${i.id}:outcome`);
    const failed = action !== 'Ignored' && !action.endsWith('Kept') && h % 10 === 0;
    return [{ ...i, action, intent, failed, resolvedAt: failed ? undefined : new Date(due + ((h % 20) + 1) * 3600000).toISOString() }];
  });
}

export function CampaignOutcome({ campaign: c }: { campaign: Certification }) {
  const items = React.useMemo(() => campaignItems(c), [c]);
  const rows = React.useMemo(() => outcomeRows(c), [c]);
  const kept = items.filter((i) => i.decision === 'approve').length;
  const changed = rows.filter((r) => !r.failed && r.action !== 'Ignored' && !r.action.endsWith('Kept')).length;
  const failed = rows.filter((r) => r.failed).length;
  const notReviewed = rows.filter((r) => !r.decision).length;
  const orphan = c.type === 'orphan-account';

  const columns: Column<OutcomeRow>[] = [
    {
      id: 'subject',
      header: orphan ? 'Account' : 'User Identity',
      width: '22%',
      sortable: true,
      value: (r) => r.subjectName,
      render: (r) => <IdentityCell name={r.subjectName} email={r.subjectEmail} />,
    },
    { id: 'access', header: 'Access Item', width: '20%', sortable: true, value: (r) => r.accessName, render: (r) => <span className="block truncate text-text-primary">{r.accessName}</span> },
    { id: 'type', header: 'Type', width: 130, value: (r) => r.accessType, render: (r) => <StatusChip intent="neutral" dot={false} label={r.accessType} /> },
    {
      id: 'app',
      header: 'Application',
      width: 140,
      sortable: true,
      value: (r) => r.applicationName ?? '',
      render: (r) => (r.applicationId && r.applicationName ? <ApplicationCell id={r.applicationId} name={r.applicationName} /> : <span className="text-text-disabled">—</span>),
    },
    { id: 'action', header: 'Decision', width: 200, sortable: true, value: (r) => r.action, render: (r) => <StatusChip intent={r.intent} dot={false} label={r.action} /> },
    {
      id: 'resolved',
      header: 'Resolved At',
      width: 190,
      sortable: true,
      value: (r) => r.resolvedAt ?? '',
      render: (r) =>
        r.failed ? (
          <StatusChip intent="danger" label="Failed to Resolve" />
        ) : (
          <span className="whitespace-nowrap text-text-secondary">{r.resolvedAt ? formatDateTime(r.resolvedAt) : '—'}</span>
        ),
    },
  ];

  return (
    <DetailShell
      avatar={<Avatar name={c.name} size="md" kind="entity" />}
      title={`${c.name} Outcome`}
      chips={<StatusChip intent="neutral" dot={false} label={`${TYPE_LABEL[c.type]} Review`} />}
      description={`Completed ${formatDate(campaignDueOn(c))} · ${items.length} items reviewed`}
    >
      <div className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatTile label={orphan ? 'Linked' : 'Certified'} value={orphan ? rows.filter((r) => r.decision === 'link').length : kept} tone="success" icon={<CheckCircleOutline />} hint={orphan ? 'Linked to a user identity' : 'Kept as it is'} />
          <StatTile label="Changed" value={changed} tone="brand" icon={<RemoveCircleOutline />} hint="Removed, suspended or deleted" />
          <StatTile label="Not Reviewed" value={notReviewed} tone="warning" icon={<HourglassEmptyOutlined />} hint="The no-response outcome applied" />
          <StatTile label="Failed to Resolve" value={failed} tone="danger" icon={<ErrorOutline />} hint="Needs a manual fix" />
        </div>
        <Card title={`Outcomes (${rows.length})`} icon={<FactCheck />} padding="none">
          <DataTable
            layout="fixed"
            columns={columns}
            rows={rows}
            paginated
            emptyTitle="Nothing Changed"
            emptyMessage="Every item in this campaign was kept."
          />
        </Card>
      </div>
    </DetailShell>
  );
}
