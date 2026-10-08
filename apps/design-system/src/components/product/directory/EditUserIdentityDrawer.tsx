'use client';

import * as React from 'react';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { Button, Drawer, Input, Select } from '@ds/components';
import type { UserIdentityRow } from '@/data/directory';

export interface EditUserIdentityValues {
  name: string;
  email: string;
  jobTitle: string;
  department: string;
  /** Empty string: no manager. */
  managerId: string;
}

/**
 * Edit one user identity's profile — the fields an admin corrects when the HR feed is
 * wrong or late. Status and access are not here: those change through lifecycle events,
 * not by typing over them.
 */
export function EditUserIdentityDrawer({
  open,
  identity,
  managerId,
  departments,
  managerOptions,
  onClose,
  onSave,
}: {
  open: boolean;
  identity: UserIdentityRow | null;
  managerId?: string;
  departments: string[];
  /** Everyone who can be a manager — the person being edited is left out by the caller. */
  managerOptions: { value: string; label: string }[];
  onClose: () => void;
  onSave: (values: EditUserIdentityValues) => void;
}) {
  const [values, setValues] = React.useState<EditUserIdentityValues>({
    name: '',
    email: '',
    jobTitle: '',
    department: '',
    managerId: '',
  });

  // Re-seed from the row each time the drawer opens for someone.
  React.useEffect(() => {
    if (!open || !identity) return;
    setValues({
      name: identity.name,
      email: identity.email,
      jobTitle: identity.jobTitle,
      department: identity.department,
      managerId: managerId ?? '',
    });
  }, [open, identity, managerId]);

  const set = (patch: Partial<EditUserIdentityValues>) => setValues((v) => ({ ...v, ...patch }));
  const nameMissing = values.name.trim() === '';
  const save = () => {
    if (nameMissing) return;
    onSave({ ...values, name: values.name.trim(), email: values.email.trim(), jobTitle: values.jobTitle.trim() });
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={identity ? `Edit ${identity.name}` : 'Edit user identity'}
      subtitle="Correct the profile when the HR record is wrong or has not caught up yet."
      icon={<EditOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={nameMissing}>
            Save changes
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-4">
        <Input
          label="Name"
          required
          value={values.name}
          onChange={(e) => set({ name: e.target.value })}
          placeholder="Enter full name e.g. Priya Sharma"
          error={nameMissing ? 'Enter a name.' : undefined}
          fullWidth
        />
        <Input
          label="Email"
          type="email"
          value={values.email}
          onChange={(e) => set({ email: e.target.value })}
          placeholder="Enter work email e.g. priya.sharma@acme.com"
          fullWidth
        />
        <Input
          label="Job title"
          value={values.jobTitle}
          onChange={(e) => set({ jobTitle: e.target.value })}
          placeholder="Enter job title e.g. Engineering Manager"
          fullWidth
        />
        <Select
          label="Department"
          placeholder="Select department"
          options={departments.map((d) => ({ value: d, label: d }))}
          value={values.department}
          onChange={(department) => set({ department })}
        />
        {/* An external has a sponsor, set on External Identities — not a manager. */}
        {identity?.kind !== 'external' && (
          <Select
            label="Manager"
            placeholder="Select manager"
            options={managerOptions}
            value={values.managerId}
            onChange={(id) => set({ managerId: id })}
          />
        )}
      </div>
    </Drawer>
  );
}

export default EditUserIdentityDrawer;
