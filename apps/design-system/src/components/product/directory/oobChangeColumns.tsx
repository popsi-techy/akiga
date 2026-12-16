import * as React from 'react';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import HighlightOffOutlined from '@mui/icons-material/HighlightOffOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ManageAccountsOutlined from '@mui/icons-material/ManageAccountsOutlined';
import ReplayOutlined from '@mui/icons-material/ReplayOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import { Avatar, Button, Tooltip, type Column } from '@ds/components';
import { oobTypeMeta, type OobChange, type OobStatus } from '@/data/out-of-band';
import type { ObjectSyncRun } from '@/data/reconciliation';
import { formatDateTime } from '@/lib/datetime';
import { OobStatusChip } from './OutOfBandResolveDrawer';
import { SyncTypeChip } from './SyncTypeChip';
import { ApplicationCell } from './appResources';

export const OOB_STATUSES: OobStatus[] = ['open', 'accepted', 'reverting', 'reverted', 'revert-failed'];

/**
 * The inbound change table's columns, in the Provisioning Tasks layout (ADR-0088 family): the
 * change as the task, the fetch event as the operation, then where it was found, when, how the
 * sync started, its status and the actions. Shared by an application's Review Inbound Changes and
 * the reviewer's Work Items, so the two never drift apart.
 */
export function oobChangeColumns({
  triggerOf,
  onOpen,
  onRetry,
  showStatus = true,
}: {
  /** How the sync that found the change started. */
  triggerOf: (r: OobChange) => ObjectSyncRun['trigger'];
  /** Opens the change; with a decision, straight to that decision's modal. */
  onOpen: (r: OobChange, decision?: 'accept' | 'undo') => void;
  onRetry: (r: OobChange) => void;
  /** Off where every row has the same status (a Pending tab). */
  showStatus?: boolean;
}): Column<OobChange>[] {
  return [
  {
    id: 'change',
    header: 'Task',
    width: 300,
    sortable: true,
    value: (r) => oobTypeMeta(r.type).changeLabel,
    render: (r) => {
      const label = oobTypeMeta(r.type).changeLabel;
      // The account the change acted on (an entitlement created has none); the identity is in the drawer.
      const who = r.accountName;
      return (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={label} size="s" kind="entity" />
          <span className="min-w-0">
            <span className="block truncate text-body-sm-medium text-text-primary">{label}</span>
            <span className="flex min-w-0 items-center gap-2 text-caption text-text-secondary">
              {who ? (
                <span className="flex min-w-0 items-center gap-1">
                  <ManageAccountsOutlined sx={{ fontSize: 14 }} className="shrink-0" aria-label="Account" />
                  <span className="truncate">{who}</span>
                </span>
              ) : null}
              {r.entitlementName ? (
                <span className="flex min-w-0 items-center gap-1">
                  <ShieldOutlined sx={{ fontSize: 14 }} className="shrink-0" />
                  <span className="truncate">{r.entitlementName}</span>
                </span>
              ) : null}
            </span>
          </span>
        </span>
      );
    },
  },
  {
    id: 'event',
    header: 'Event Type',
    sortable: true,
    width: 180,
    value: (r) => r.syncRun?.event ?? '',
    render: (r) => r.syncRun?.event ?? '—',
  },
  {
    id: 'application',
    header: 'Application',
    sortable: true,
    width: 180,
    value: (r) => r.applicationName,
    render: (r) => <ApplicationCell id={r.applicationId} name={r.applicationName} />,
  },
  {
    id: 'detectedAt',
    header: 'Sync Time',
    sortable: true,
    width: 190,
    value: (r) => r.syncRun?.at ?? r.detectedAt,
    render: (r) => <span className="text-text-secondary">{formatDateTime(r.syncRun?.at ?? r.detectedAt)}</span>,
  },
  {
    id: 'trigger',
    header: 'Sync Type',
    sortable: true,
    width: 140,
    value: (r) => triggerOf(r),
    render: (r) => <SyncTypeChip trigger={triggerOf(r)} />,
  },
  ...(showStatus
    ? [
      {
        id: 'status',
        header: 'Status',
        sortable: true,
        width: 140,
        value: (r: OobChange) => OOB_STATUSES.indexOf(r.status),
        render: (r: OobChange) => <OobStatusChip status={r.status} />,
      },
      ]
    : []),
  {
    id: 'actions',
    header: 'Actions',
    width: 152,
    align: 'right',
    value: () => '',
    render: (r) => {
      const subject = r.accountName ?? r.entitlementName ?? 'change';
      return (
        <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
          {r.status === 'open' ? (
            <>
              <Tooltip title="Accept">
                <Button variant="tertiary" size="sm" iconOnly aria-label={`Accept change on ${subject}`} onClick={() => onOpen(r, 'accept')}>
                  <CheckCircleOutline sx={{ fontSize: 18 }} color="success" />
                </Button>
              </Tooltip>
              <Tooltip title="Revert">
                <Button variant="tertiary" size="sm" iconOnly aria-label={`Revert change on ${subject}`} onClick={() => onOpen(r, 'undo')}>
                  <HighlightOffOutlined sx={{ fontSize: 18 }} color="error" />
                </Button>
              </Tooltip>
            </>
          ) : null}
          {r.status === 'revert-failed' ? (
            <Tooltip title="Retry Revert">
              <Button variant="tertiary" size="sm" iconOnly aria-label={`Retry revert on ${subject}`} onClick={() => onRetry(r)}>
                <ReplayOutlined sx={{ fontSize: 18 }} />
              </Button>
            </Tooltip>
          ) : null}
          <Tooltip title="View Details">
            <Button variant="tertiary" size="sm" iconOnly aria-label={`View change on ${subject}`} onClick={() => onOpen(r)}>
              <InfoOutlined sx={{ fontSize: 18 }} />
            </Button>
          </Tooltip>
        </div>
      );
    },
  },
  ];
}
