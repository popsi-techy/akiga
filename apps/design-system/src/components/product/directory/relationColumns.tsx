'use client';

import * as React from 'react';
import { IdentityCell, PathName, StatusChip, type Column } from '@ds/components';
import type { EntitlementRow, RoleRow, AppAccountRow, UserIdentityRow, ApplicationRow } from '@/data/directory';
import { accountAvatarKind, ApplicationCell } from './appResources';
import { EntityAvatar, type EntityKind } from './EntityAvatar';
import { RiskScoreChip } from './RiskScoreChip';

/** Reusable relationship-table column sets, so every detail tab lists related
    entities identically (and each is row-clickable for cross-navigation). */

export const entitlementColumns: Column<EntitlementRow>[] = [
  {
    id: 'name',
    header: 'Entitlement',
    sortable: true,
    value: (r) => r.name,
    render: (r) => (
      <div className="flex items-center gap-3">
        <EntityAvatar kind="entitlement" name={r.name} />
        <PathName text={r.name} className="text-body-sm-strong text-text-primary" />
      </div>
    ),
  },
  { id: 'application', header: 'Application', sortable: true, value: (r) => r.applicationName, render: (r) => <ApplicationCell id={r.applicationId} name={r.applicationName} /> },
  { id: 'risk', header: 'Risk Score', sortable: true, align: 'right', value: (r) => r.risk, render: (r) => <RiskScoreChip score={r.risk} /> },
];

export const applicationColumns: Column<ApplicationRow>[] = [
  {
    id: 'name',
    header: 'Application',
    sortable: true,
    value: (r) => r.name,
    render: (r) => (
      <div className="flex items-center gap-3">
        <EntityAvatar kind="application" name={r.name} appType={r.appType} />
        <span className="text-body-sm-strong text-text-primary">{r.name}</span>
      </div>
    ),
  },
  { id: 'description', header: 'Description', value: (r) => r.description, render: (r) => <span className="text-text-secondary">{r.description}</span> },
];

export const accountColumns: Column<AppAccountRow>[] = [
  {
    id: 'name',
    header: 'Account',
    sortable: true,
    wrap: true,
    value: (r) => r.accountName,
    render: (r) => (
      <IdentityCell
        name={r.accountName}
        email={r.email}
        kind={accountAvatarKind(r)}
        trailing={r.orphan ? <StatusChip intent="warning" label="Orphan" /> : undefined}
      />
    ),
  },
  {
    id: 'application',
    header: 'Application',
    sortable: true,
    value: (r) => r.applicationName,
    render: (r) => <ApplicationCell id={r.applicationId} name={r.applicationName} />,
  },
];

export const peopleColumns: Column<UserIdentityRow>[] = [
  {
    id: 'name',
    header: 'User Identity',
    sortable: true,
    wrap: true,
    value: (r) => r.name,
    render: (r) => <IdentityCell name={r.name} email={r.email} />,
  },
  { id: 'department', header: 'Department', sortable: true, value: (r) => r.department, render: (r) => <span className="text-text-secondary">{r.department}</span> },
];

export function roleColumns(kind: Extract<EntityKind, 'technical-role' | 'business-role'>, header: string): Column<RoleRow>[] {
  return [
    {
      id: 'name',
      header,
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-3">
          <EntityAvatar kind={kind} name={r.name} />
          <span className="text-body-sm-strong text-text-primary">{r.name}</span>
        </div>
      ),
    },
    { id: 'description', header: 'Description', value: (r) => r.description, render: (r) => <span className="text-text-secondary">{r.description}</span> },
    { id: 'risk', header: 'Risk Score', sortable: true, align: 'right', value: (r) => r.risk, render: (r) => <RiskScoreChip score={r.risk} /> },
  ];
}
