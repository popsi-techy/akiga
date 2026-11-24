'use client';

import * as React from 'react';
import SupervisorAccountOutlined from '@mui/icons-material/SupervisorAccountOutlined';
import { TableSelectDrawer } from '@ds/components';

export interface ManagerCandidate {
  id: string;
  name: string;
  email: string;
  jobTitle?: string;
  department?: string;
}

/**
 * Pick one manager for one user identity — the Workforce list's Manager cell and the user
 * identity page both open this, the same way an orphan account opens Link User Identity: a
 * single-select table of the workforce, the current manager pre-selected.
 */
export function AssignManagerDrawer({
  person,
  candidates,
  onClose,
  onAssign,
  onRemove,
}: {
  /** Who gets the manager; `null` closes the drawer. */
  person: { id: string; name: string; managerId?: string } | null;
  /** The workforce to choose from. The person themself is left out here. */
  candidates: ManagerCandidate[];
  onClose: () => void;
  onAssign: (managerId: string) => void;
  /** Clear the current manager: deselect them, then Remove Manager. */
  onRemove?: () => void;
}) {
  const rows = React.useMemo(
    () =>
      candidates
        .filter((c) => c.id !== person?.id)
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((c) => ({
          id: c.id,
          name: c.name,
          description: c.email,
          data: { jobTitle: c.jobTitle || '—', department: c.department || '—' },
        })),
    [candidates, person],
  );
  const changing = Boolean(person?.managerId);
  return (
    <TableSelectDrawer
      open={person !== null}
      onClose={onClose}
      title={changing ? `Change ${person?.name}'s Manager` : `Assign a Manager to ${person?.name ?? ''}`}
      subtitle="The manager answers for this person's access and reviews it in User Manager certifications."
      icon={<SupervisorAccountOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      nameHeader="Name"
      descriptionHeader="Email"
      descriptionPlacement="below-name"
      entity="manager"
      avatarKind="person"
      selectionMode="single"
      confirmLabel={changing ? 'Change Manager' : 'Assign Manager'}
      // With a manager set, deselecting them turns the button into Remove Manager.
      allowEmpty={changing && Boolean(onRemove)}
      emptyConfirmLabel="Remove Manager"
      showRisk={false}
      extraColumns={[
        { id: 'jobTitle', header: 'Job Title', width: 180 },
        { id: 'department', header: 'Department', width: 150 },
      ]}
      selectedIds={person?.managerId ? [person.managerId] : []}
      rows={rows}
      onApply={(ids) => {
        const next = ids[0];
        if (!next && changing) onRemove?.();
        else if (next && next !== person?.managerId) onAssign(next);
        onClose();
      }}
      emptyTitle="No Managers"
      emptyMessage="There is no other internal identity to choose as a manager yet."
    />
  );
}

export default AssignManagerDrawer;
