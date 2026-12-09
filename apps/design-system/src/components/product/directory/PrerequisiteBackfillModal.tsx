'use client';

/**
 * Adding a prerequisite to an entitlement that app accounts already hold. A prerequisite must be
 * assigned before the entitlement, so those accounts are assigned it as part of adding the link;
 * this dialog names them first. It is not optional: Cancel leaves the link unadded, and there is no
 * way to add the link while skipping accounts.
 */
import * as React from 'react';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import { Button, DataTable, IdentityCell, Modal, StatusChip, type Column } from '@ds/components';
import type { EntitlementRow } from '@/data/directory';
import type { PrerequisiteGap } from '@/data/entitlement-links';
import { ApplicationCell } from './appResources';

export function PrerequisiteBackfillModal({
  entitlement,
  prerequisites,
  gaps,
  onCancel,
  onConfirm,
  removal,
}: {
  entitlement: EntitlementRow;
  /** The prerequisites being added. */
  prerequisites: EntitlementRow[];
  /** Null while closed. */
  gaps: PrerequisiteGap[] | null;
  onCancel: () => void;
  onConfirm: () => void;
  /** Removing a link instead of adding a prerequisite: Break Loop or Remove Child. Changes the copy. */
  removal?: { what: string; confirmLabel: string };
}) {
  const rows = React.useMemo(() => (gaps ?? []).map((g) => ({ id: g.account.id, ...g })), [gaps]);
  const n = rows.length;
  const names = prerequisites.map((p) => p.name).join(', ');

  const columns: Column<(typeof rows)[number]>[] = [
    {
      id: 'account',
      header: 'App Account',
      width: 220,
      value: (r) => r.account.accountName,
      render: (r) => <IdentityCell kind="entity" name={r.account.accountName} email={r.account.identityName ?? 'Not linked to a user identity'} />,
    },
    {
      id: 'application',
      header: 'Application',
      width: 150,
      value: (r) => r.account.applicationName,
      render: (r) => <ApplicationCell id={r.account.applicationId} name={r.account.applicationName} />,
    },
    ...(removal
      ? []
      : [
          {
            id: 'holds',
            header: `Holds ${entitlement.name}`,
            width: 150,
            value: (r: (typeof rows)[number]) => r.holds ?? '',
            render: (r: (typeof rows)[number]) => <StatusChip intent="neutral" dot={false} label={r.holds === 'direct' ? 'Assigned' : 'Inherited'} />,
          },
        ]),
    {
      id: 'missing',
      header: 'Will Be Assigned',
      value: (r) => r.missing.map((m) => m.name).join(', '),
      render: (r) => (
        <span className="block truncate text-body-sm text-text-primary" title={r.missing.map((m) => m.name).join(', ')}>
          {r.missing.map((m) => m.name).join(', ')}
        </span>
      ),
    },
  ];

  return (
    <Modal
      open={gaps !== null}
      onClose={onCancel}
      icon={<RuleOutlined />}
      title="Assign Prerequisites to App Accounts"
      subtitle={
        removal
          ? `${removal.what} takes a prerequisite away from ${n} app ${n === 1 ? 'account' : 'accounts'} that held it only through this link.`
          : `${n} app ${n === 1 ? 'account holds' : 'accounts hold'} ${entitlement.name} without ${names}, which must be assigned first.`
      }
      width={880}
      footer={
        <>
          <Button variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button onClick={onConfirm}>{`${removal ? removal.confirmLabel : 'Add'} and Assign to ${n} App ${n === 1 ? 'Account' : 'Accounts'}`}</Button>
        </>
      }
    >
      <div className="flex flex-col gap-3">
        <p className="text-body-sm text-text-secondary">
          {removal
            ? 'A prerequisite is required, so each app account below is assigned it directly before the link is removed.'
            : `A prerequisite is required, so adding it assigns it to every app account below. To leave an account without it, remove ${entitlement.name} from that account first.`}
        </p>
        <DataTable layout="fixed" columns={columns} rows={rows} />
      </div>
    </Modal>
  );
}
