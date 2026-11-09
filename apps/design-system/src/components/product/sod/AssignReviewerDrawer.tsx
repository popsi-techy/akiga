'use client';

import * as React from 'react';
import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import { TableSelectDrawer } from '@ds/components';
import { sodReviewers } from '@/data/sod';

/**
 * Pick the one reviewer who owns a violation: the admin list's Assignee cell opens it, the
 * same way the Workforce Manager cell opens Assign a Manager. A single-select table of the
 * SoD reviewers, the current one pre-selected.
 */
export function AssignReviewerDrawer({
  violation,
  onClose,
  onAssign,
}: {
  /** The violation being assigned; `null` closes the drawer. */
  violation: { userName: string; assigneeId?: string } | null;
  onClose: () => void;
  onAssign: (reviewerId: string) => void;
}) {
  const rows = React.useMemo(
    () =>
      [...sodReviewers]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({ id: p.id, name: p.name, description: p.email ?? '', data: { title: p.title || '—' } })),
    [],
  );
  const changing = Boolean(violation?.assigneeId);
  return (
    <TableSelectDrawer
      open={violation !== null}
      onClose={onClose}
      title={changing ? `Change Reviewer for ${violation?.userName}` : `Assign a Reviewer to ${violation?.userName ?? ''}`}
      subtitle="The reviewer resolves this violation and sees it in their SoD Policy Violation queue."
      icon={<AssignmentIndOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      nameHeader="Name"
      descriptionHeader="Email"
      descriptionPlacement="below-name"
      entity="reviewer"
      avatarKind="person"
      selectionMode="single"
      confirmLabel={changing ? 'Change Reviewer' : 'Assign Reviewer'}
      showRisk={false}
      extraColumns={[{ id: 'title', header: 'Job Title', width: 180 }]}
      selectedIds={violation?.assigneeId ? [violation.assigneeId] : []}
      rows={rows}
      onApply={(ids) => {
        const next = ids[0];
        if (next && next !== violation?.assigneeId) onAssign(next);
        onClose();
      }}
      emptyTitle="No Reviewers"
      emptyMessage="There is no SoD reviewer to choose yet."
    />
  );
}

export default AssignReviewerDrawer;
