'use client';

import * as React from 'react';
import EditOutlined from '@mui/icons-material/EditOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import { Button, Drawer, FormSection, Input, Select } from '@ds/components';
import type { UserIdentityRow } from '@/data/directory';
import type { CustomAttribute } from '@/data/custom-attributes';
import type { CustomValues } from '@/data/custom-attribute-values';
import { CustomAttributeFields, customValueErrors } from './CustomAttributeFields';
import { lowercaseEmailNote } from './emailNote';

export interface EditUserIdentityValues {
  name: string;
  email: string;
  jobTitle: string;
  department: string;
  /** Empty string: no manager. */
  managerId: string;
  /** Custom attribute values, by attribute id. */
  custom: CustomValues;
}

/**
 * Edit one user identity's profile — the fields an admin corrects when the HR feed is
 * wrong or late — and the tenant's custom attributes. Status and access are not here: those
 * change through lifecycle events, not by typing over them.
 */
export function EditUserIdentityDrawer({
  open,
  identity,
  managerId,
  departments,
  managerOptions,
  customAttributes = [],
  customValues = {},
  onClose,
  onSave,
}: {
  open: boolean;
  identity: UserIdentityRow | null;
  managerId?: string;
  departments: string[];
  /** Everyone who can be a manager — the person being edited is left out by the caller. */
  managerOptions: { value: string; label: string }[];
  /** The tenant's custom attributes, and this person's values for them. */
  customAttributes?: CustomAttribute[];
  customValues?: CustomValues;
  onClose: () => void;
  onSave: (values: EditUserIdentityValues) => void;
}) {
  const [values, setValues] = React.useState<EditUserIdentityValues>({
    name: '',
    email: '',
    jobTitle: '',
    department: '',
    managerId: '',
    custom: {},
  });
  const [touched, setTouched] = React.useState(false);

  // Re-seed from the row each time the drawer opens for someone.
  React.useEffect(() => {
    if (!open || !identity) return;
    setValues({
      name: identity.name,
      email: identity.email,
      jobTitle: identity.jobTitle,
      department: identity.department,
      managerId: managerId ?? '',
      custom: { ...customValues },
    });
    setTouched(false);
    // customValues is read fresh on open; a new object each render must not re-seed mid-edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, identity, managerId]);

  const set = (patch: Partial<EditUserIdentityValues>) => setValues((v) => ({ ...v, ...patch }));
  const nameMissing = values.name.trim() === '';
  const customInvalid = Object.keys(customValueErrors(customAttributes, values.custom)).length > 0;
  const save = () => {
    setTouched(true);
    if (nameMissing || customInvalid) return;
    onSave({ ...values, name: values.name.trim(), email: values.email.trim().toLowerCase(), jobTitle: values.jobTitle.trim() });
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={identity ? `Edit ${identity.name}` : 'Edit User Identity'}
      subtitle="Correct the profile when the HR record is wrong or has not caught up yet."
      icon={<EditOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={nameMissing || (touched && customInvalid)}>
            Save Changes
          </Button>
        </>
      }
    >
      <div className="flex flex-col">
        <FormSection title="Profile" icon={<BadgeOutlined sx={{ fontSize: 18 }} />}>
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
            helperText={lowercaseEmailNote(values.email)}
            fullWidth
          />
          <Input
            label="Job Title"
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
        </FormSection>
        {customAttributes.length ? (
          <FormSection title="Custom Attributes" icon={<TuneOutlined sx={{ fontSize: 18 }} />} spaced hint="Defined in System Settings › Custom Attributes.">
            <CustomAttributeFields
              attributes={customAttributes}
              values={values.custom}
              onChange={(custom) => set({ custom })}
              showErrors={touched}
            />
          </FormSection>
        ) : null}
      </div>
    </Drawer>
  );
}

export default EditUserIdentityDrawer;
