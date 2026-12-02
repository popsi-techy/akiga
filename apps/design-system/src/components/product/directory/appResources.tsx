'use client';

import * as React from 'react';
import EditOutlined from '@mui/icons-material/EditOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import { ViewDetailsButton, AppIcon, CellActions, IdentityCell, TextAction, Menu, StatusChip, type Column, type FilterOption, type MenuActionItem } from '@ds/components';
import { formatDateTime } from '@/lib/datetime';
import { getEntitlementEdit, getStoredEntitlement, listStoredEntitlements } from '@/data/entitlements-store';
import { getEntitlementType, listEntitlementTypes } from '@/data/entitlement-types';
import {
  APP_ACCOUNT_TYPES,
  getAppAccountEdit,
  getStoredAppAccount,
  type AppAccountStatus,
  type AppAccountType,
} from '@/data/app-accounts-store';
import { listApplications, listWorkforceIdentities, type AppAccountRow, type EntitlementRow } from '@/data/directory';
import { identityManager } from '@/data/identity-profile';
import { ORPHAN_STATUS, orphanStatusOf } from '@/data/orphan-status';
import { EntityAvatar } from './EntityAvatar';
import { RiskScoreChip } from './RiskScoreChip';
import type { AppAccountDraft } from './AddAppAccountDrawer';
import type { AddEntitlementDrawer } from './AddEntitlementDrawer';
import LinkOutlined from '@mui/icons-material/LinkOutlined';

/**
 * App accounts and entitlements as every list reads them — inside one application's
 * Application Resources tab, on the global App Accounts and Entitlements pages, and on
 * Orphan Accounts. One set of columns and one source for the values seeded records do not
 * carry, so a row reads the same wherever it is listed, and the same before and after an edit.
 */

/** FNV-1a — a stable seed from an id, for the demo values seeded records do not carry. */
function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/** The demo clock the reconciliation data reasons from. */
const NOW = Date.parse('2026-08-12T00:34:00.000Z');

export interface AccountMeta {
  type: AppAccountType;
  status: AppAccountStatus;
  manager: string | null;
  modifiedAt: string;
  firstName?: string;
  lastName?: string;
}

/**
 * An account's type, status, its owner's manager, and when it last changed. Created and
 * edited accounts carry their own; seeded catalog accounts carry none, so they get stable demo
 * values from their id. An orphan is linked to no identity, so it has no manager.
 */
/**
 * The avatar shape for an app account. A human account — a person's login — takes the
 * round person avatar; a service account is a thing and keeps the rounded square
 * (owner's call, 2026-10-26: the shape follows who uses the account, not the record kind).
 */
export function accountAvatarKind(r: Pick<AppAccountRow, 'id' | 'identityId'>): 'person' | 'entity' {
  return accountMeta(r).type === 'Service' ? 'entity' : 'person';
}

/**
 * An account's manager is its owner's manager — a fact about the person, so every account a user
 * identity owns shows the same one. From the HR profile when it has one; otherwise a stable pick
 * from the rest of the workforce (never an external identity, never the owner). An orphan is
 * linked to no identity and so has no manager.
 */
function managerOf(identityId: string | null): string | null {
  if (!identityId) return null;
  const known = identityManager(identityId)?.name;
  if (known) return known;
  const pool = listWorkforceIdentities().filter((p) => p.id !== identityId);
  return pool.length ? pool[hash(identityId) % pool.length].name : null;
}

export function accountMeta(r: Pick<AppAccountRow, 'id' | 'identityId'>): AccountMeta {
  const h = hash(r.id);
  const manager = managerOf(r.identityId);
  const stored = getStoredAppAccount(r.id);
  if (stored) {
    return {
      type: stored.accountType ?? 'User',
      // A new account is in use until someone disables it.
      status: stored.status ?? 'Active',
      manager,
      modifiedAt: stored.updatedAt ?? stored.createdAt,
      firstName: stored.firstName,
      lastName: stored.lastName,
    };
  }
  const edit = getAppAccountEdit(r.id);
  if (edit) {
    return {
      type: edit.accountType,
      status: edit.status ?? 'Active',
      manager,
      modifiedAt: edit.updatedAt,
      firstName: edit.firstName,
      lastName: edit.lastName,
    };
  }
  return {
    type: APP_ACCOUNT_TYPES[h % 7 === 0 ? 2 : h % 5 === 0 ? 1 : 0],
    // Seeded accounts: about one in nine disabled, stable per id.
    status: h % 9 === 0 ? 'Disabled' : 'Active',
    manager,
    modifiedAt: new Date(NOW - (h % (60 * 24 * 60)) * 60 * 1000).toISOString(),
  };
}

/** The account as the form edits it, filled from the row and its meta. */
export function accountDraft(r: AppAccountRow): AppAccountDraft {
  const meta = accountMeta(r);
  const [first = '', ...rest] = (r.identityName ?? '').split(' ');
  return {
    id: r.id,
    accountName: r.accountName,
    email: r.email,
    firstName: meta.firstName ?? first,
    lastName: meta.lastName ?? rest.join(' '),
    accountType: meta.type,
    status: meta.status,
  };
}

export interface EntitlementMeta {
  type: string;
  modifiedAt: string;
  active: boolean;
  value: string;
  requestable: boolean;
}

/**
 * An entitlement's type, status, value, whether it can be requested, and when it last
 * changed. Ones added by hand carry their own; seeded catalog entitlements carry none, so they
 * get stable demo values from their id.
 */
/**
 * Apps seeded from their real access model carry their real types instead of a demo one: Zoho CRM
 * roles are ROLE, its groups GROUP, and its profiles and profile permissions PERMISSION.
 */
function seededType(id: string): string | null {
  if (!id.startsWith('ent-zc-')) return null;
  if (id.startsWith('ent-zc-role-')) return 'ROLE';
  if (id.startsWith('ent-zc-group-')) return 'GROUP';
  return 'PERMISSION';
}

export function entitlementMeta(id: string, name = ''): EntitlementMeta {
  const fallbackValue = name.toLowerCase().replace(/[^a-z0-9]+/g, '_');
  const stored = listStoredEntitlements().find((e) => e.id === id);
  if (stored) {
    return {
      type: getEntitlementType(stored.entitlementTypeId)?.name ?? '—',
      modifiedAt: stored.updatedAt ?? stored.createdAt,
      // A new entitlement is in use until someone retires it.
      active: true,
      value: stored.value,
      requestable: stored.requestable ?? false,
    };
  }
  const h = hash(id);
  // Seeded entitlements: about one in six retired, stable per id.
  const active = h % 6 !== 0;
  const edit = getEntitlementEdit(id);
  if (edit) {
    return {
      type: getEntitlementType(edit.entitlementTypeId)?.name ?? '—',
      modifiedAt: edit.updatedAt,
      active,
      value: edit.value,
      requestable: edit.requestable ?? false,
    };
  }
  // The real type names from Entitlement Types, so a seeded row reads the same before and
  // after it is edited.
  const types = ['ROLE', 'GROUP', 'PERMISSION'];
  return {
    type: seededType(id) ?? types[h % types.length],
    modifiedAt: new Date(NOW - (h % (90 * 24 * 60)) * 60 * 1000).toISOString(),
    active,
    value: fallbackValue,
    requestable: h % 3 === 0,
  };
}

/** The entitlement as the form edits it. */
export function entitlementDraft(
  r: EntitlementRow,
): NonNullable<React.ComponentProps<typeof AddEntitlementDrawer>['editing']> {
  const stored = getStoredEntitlement(r.id);
  const edit = getEntitlementEdit(r.id);
  const meta = entitlementMeta(r.id, r.name);
  const typeName = meta.type.toLowerCase();
  return {
    id: r.id,
    name: r.name,
    value: meta.value,
    description: r.description,
    entitlementTypeId:
      stored?.entitlementTypeId ??
      edit?.entitlementTypeId ??
      listEntitlementTypes().find((t) => t.name.toLowerCase() === typeName)?.id ??
      '',
    risk: r.risk,
    requestable: meta.requestable,
  };
}

export function EntitlementStatusChip({ active }: { active: boolean }) {
  return active ? <StatusChip intent="success" label="Active" /> : <StatusChip intent="neutral" label="Inactive" />;
}

/**
 * App type by application id. Read once and kept for a moment: a list renders this for every
 * row on every render, and each read of the application list walks the browser's stores.
 */
let appTypeCache: { at: number; byId: Map<string, string> } | null = null;
function appTypeOf(id: string): string | undefined {
  const now = Date.now();
  if (!appTypeCache || now - appTypeCache.at > 2000) {
    appTypeCache = { at: now, byId: new Map(listApplications().map((a) => [a.id, a.appType])) };
  }
  return appTypeCache.byId.get(id);
}

/**
 * The application's real vendor logo (DS AppIcon), as on the application pages. A custom
 * instance name ("Finance SAP") is looked up through its app type, so it still gets its logo.
 */
/** An application's own mark in its primary (name) column: the vendor logo tile, 28px. */
export function ApplicationAvatar({ id, name }: { id?: string; name: string }) {
  return <EntityAvatar kind="application" name={name} appType={id ? appTypeOf(id) : undefined} />;
}

export function ApplicationIcon({ id, name, size = 20 }: { id?: string; name: string; size?: number }) {
  const appType = id ? appTypeOf(id) : undefined;
  return <AppIcon app={name} logoFrom={appType} size={size} variant="outlined" />;
}

/**
 * THE application option in any Filter, everywhere: the bare vendor logo (no tile or outline,
 * as in ApplicationCell), then the name. `optionId` is what the filter matches on (an id or a
 * name); `appId`, when known, finds the logo of a custom instance ("Finance SAP") through its
 * app type.
 */
export function applicationFilterOption(optionId: string, name: string, appId?: string): FilterOption {
  const appType = appId ? appTypeOf(appId) : undefined;
  return { id: optionId, label: name, icon: <AppIcon app={name} logoFrom={appType} size={18} variant="plain" /> };
}

/**
 * THE way an application is named in a secondary table column (an account's or an
 * entitlement's Application column), everywhere: the bare vendor logo — no tile, outline or
 * fill — then the name in secondary text. A primary column (the application itself) keeps
 * its avatar tile; this is only for the app a row belongs to.
 */
export function ApplicationCell({ id, name }: { id?: string; name?: string | null }) {
  if (!name) return <span className="text-text-secondary">—</span>;
  const appType = id ? appTypeOf(id) : undefined;
  return (
    <span className="flex min-w-0 items-center gap-2 text-text-secondary">
      <AppIcon app={name} logoFrom={appType} size={18} variant="plain" />
      <span className="min-w-0 truncate" title={name}>
        {name}
      </span>
    </span>
  );
}

function ModifiedCell({ at }: { at: string }) {
  return <span className="text-text-secondary">{formatDateTime(at)}</span>;
}

/**
 * The row's actions: View Details (the ⓘ, which opens the side panel) when the table has
 * one, then the menu with Edit — the same pair the Owners rows carry.
 */
function EditMenu({
  label,
  onEdit,
  onInfo,
  extra = [],
}: {
  label: string;
  onEdit: () => void;
  onInfo?: () => void;
  /** More items after Edit — an account's Link / Change / Unlink User Identity. */
  extra?: MenuActionItem[];
}) {
  return (
    <span
      className="flex items-center justify-end gap-0.5"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {onInfo && (
        <ViewDetailsButton label={`View details for ${label}`} onClick={onInfo} />
      )}
      <Menu ariaLabel={`Actions for ${label}`} items={[{ label: 'Edit', icon: <EditOutlined sx={{ fontSize: 18 }} />, onClick: onEdit }, ...extra]} />
    </span>
  );
}

interface ColumnOptions<Row> {
  /** Add an Application column — on the global lists, never inside one application. */
  showApplication?: boolean;
  /** Adds View Details (ⓘ) before the row's menu, opening the row in a side panel. */
  onInfo?: (r: Row) => void;
}

interface AccountColumnOptions extends ColumnOptions<AppAccountRow> {
  /** Link (or change) the account's user identity — the cell's Link and the row menu. */
  onLink?: (r: AppAccountRow) => void;
  /** Unlink the account's user identity, leaving it an orphan. */
  onUnlink?: (r: AppAccountRow) => void;
  /** Tag an orphan on its account name. Off in Orphan Accounts, whose Status column already says it. */
  orphanTag?: boolean;
}

/**
 * Account columns: who the account is (avatar, name, email), the user identity that owns it (an
 * orphan says so, with Link beside it), its application where the page spans several, its type
 * and status, its owner's manager, when it last changed, and Edit — plus Link, Change or Unlink
 * User Identity — in the row's menu.
 */
export function appAccountColumns(
  onEdit: (r: AppAccountRow) => void,
  { showApplication = false, onInfo, onLink, onUnlink, orphanTag = true }: AccountColumnOptions = {},
): Column<AppAccountRow>[] {
  return [
    {
      id: 'name',
      header: 'Account',
      sortable: true,
      // A width, so a narrowed table (side panel open) scrolls instead of crushing this column.
      width: 280,
      wrap: true,
      value: (r) => r.accountName,
      // An orphan is tagged on the account itself, so it reads the same here and in Orphan Accounts.
      render: (r) => (
        <IdentityCell
          name={r.accountName}
          email={r.email}
          kind={accountAvatarKind(r)}
          trailing={orphanTag && orphanStatusOf(r) === 'orphan' ? <StatusChip intent="warning" label="Orphan" /> : undefined}
        />
      ),
    },
    {
      id: 'identity',
      header: 'User Identity',
      sortable: true,
      width: 220,
      // Orphans sort together, after the linked ones.
      value: (r) => r.identityName ?? '￿',
      render: (r) =>
        r.identityName ? (
          // Change and Unlink on hover (ADR-0036); once unlinked, the cell offers Link.
          <CellActions
            actions={[
              ...(onLink
                ? [
                    {
                      label: 'Change User Identity',
                      ariaLabel: `Change the user identity of ${r.accountName}`,
                      icon: <EditOutlined sx={{ fontSize: 16 }} />,
                      onClick: () => onLink(r),
                    },
                  ]
                : []),
              ...(onUnlink
                ? [
                    {
                      label: 'Unlink User Identity',
                      ariaLabel: `Unlink ${r.accountName} from ${r.identityName}`,
                      icon: <LinkOffOutlined sx={{ fontSize: 16 }} />,
                      tone: 'danger' as const,
                      onClick: () => onUnlink(r),
                    },
                  ]
                : []),
            ]}
          >
            <IdentityCell name={r.identityName} />
          </CellActions>
        ) : (
          // Not linked. An orphan is already tagged on the account, so this only offers Link;
          // any other state (ignored on purpose) says so here.
          <span className="flex items-center gap-2.5">
            {orphanStatusOf(r) !== 'orphan'
              ? (() => {
                  const st = ORPHAN_STATUS[orphanStatusOf(r) ?? 'orphan'];
                  return <StatusChip intent={st.intent} label={st.label} />;
                })()
              : null}
            {onLink && orphanStatusOf(r) === 'orphan' ? (
              <TextAction onClick={() => onLink(r)} ariaLabel={`Link ${r.accountName} to a user identity`} icon={<LinkOutlined />}>
                Link
              </TextAction>
            ) : null}
          </span>
        ),
    },
    ...(showApplication
      ? [
          {
            id: 'application',
            header: 'Application',
            sortable: true,
            width: 160,
            value: (r: AppAccountRow) => r.applicationName,
            render: (r: AppAccountRow) => <ApplicationCell id={r.applicationId} name={r.applicationName} />,
          },
        ]
      : []),
    {
      id: 'type',
      header: 'Type',
      sortable: true,
      width: 112,
      value: (r) => accountMeta(r).type,
      // A classification, so a neutral chip without a dot (ADR-0022).
      render: (r) => <StatusChip intent="neutral" dot={false} label={accountMeta(r).type} />,
    },
    {
      id: 'modified',
      header: 'Last Modified',
      sortable: true,
      // Date and time together (lib/datetime), with room for the header's sort arrow.
      width: 172,
      value: (r) => accountMeta(r).modifiedAt,
      render: (r) => <ModifiedCell at={accountMeta(r).modifiedAt} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: onInfo ? 104 : 88,
      render: (r) => (
        <EditMenu
          label={r.accountName}
          onEdit={() => onEdit(r)}
          onInfo={onInfo ? () => onInfo(r) : undefined}
          extra={[
            ...(onLink
              ? [
                  {
                    label: r.identityId ? 'Change User Identity' : 'Link User Identity',
                    icon: <PersonAddAltOutlined sx={{ fontSize: 18 }} />,
                    onClick: () => onLink(r),
                  },
                ]
              : []),
            ...(onUnlink && r.identityId
              ? [{ label: 'Unlink User Identity', icon: <LinkOffOutlined sx={{ fontSize: 18 }} />, danger: true, onClick: () => onUnlink(r) }]
              : []),
          ]}
        />
      ),
    },
  ];
}

/**
 * Entitlement columns. Widths are each column's content and no more — chip, date, menu — so
 * Description, the one column without a width, keeps a readable share. Inside one application
 * there is no Application column; the page already names it.
 */
export function appEntitlementColumns(
  onEdit: (r: EntitlementRow) => void,
  { showApplication = false, onInfo }: ColumnOptions<EntitlementRow> = {},
): Column<EntitlementRow>[] {
  return [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      width: showApplication ? 160 : 140,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex min-w-0 items-center gap-3">
          <EntityAvatar kind="entitlement" name={r.name} />
          <span className="min-w-0 truncate text-body-sm-strong text-text-primary" title={r.name}>
            {r.name}
          </span>
        </div>
      ),
    },
    {
      id: 'description',
      header: 'Description',
      // Takes the spare width; this is its floor once a side panel narrows the table.
      width: 240,
      value: (r) => r.description,
      render: (r) => (
        <span className="block truncate text-text-secondary" title={r.description}>
          {r.description || '—'}
        </span>
      ),
    },
    ...(showApplication
      ? [
          {
            id: 'application',
            header: 'Application',
            sortable: true,
            width: 152,
            value: (r: EntitlementRow) => r.applicationName,
            render: (r: EntitlementRow) => <ApplicationCell id={r.applicationId} name={r.applicationName} />,
          },
        ]
      : []),
    {
      id: 'type',
      header: 'Type',
      sortable: true,
      width: 96,
      value: (r) => entitlementMeta(r.id).type,
      // A classification, so a neutral chip without a dot (ADR-0022).
      render: (r) => <StatusChip intent="neutral" dot={false} label={entitlementMeta(r.id).type} />,
    },
    {
      id: 'risk',
      header: 'Risk Score',
      sortable: true,
      width: 120,
      value: (r) => r.risk,
      render: (r) => <RiskScoreChip score={r.risk} />,
    },
    {
      // Whether it is in use — a lifecycle status, so the chip keeps its dot (ADR-0022).
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 112,
      value: (r) => (entitlementMeta(r.id).active ? 'Active' : 'Inactive'),
      render: (r) => <EntitlementStatusChip active={entitlementMeta(r.id).active} />,
    },
    {
      id: 'modified',
      header: 'Last Modified',
      sortable: true,
      // Date and time together (lib/datetime), with room for the header's sort arrow.
      width: 172,
      value: (r) => entitlementMeta(r.id).modifiedAt,
      render: (r) => <ModifiedCell at={entitlementMeta(r.id).modifiedAt} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: onInfo ? 104 : 88,
      render: (r) => <EditMenu label={r.name} onEdit={() => onEdit(r)} onInfo={onInfo ? () => onInfo(r) : undefined} />,
    },
  ];
}
