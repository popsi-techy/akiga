'use client';

import * as React from 'react';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { Button, Combobox, Drawer, FormSection, Input, Select } from '@ds/components';
import type { UserIdentityRow } from '@/data/directory';
import type { CustomAttribute } from '@/data/custom-attributes';
import type { CustomValues } from '@/data/custom-attribute-values';
import { EMPLOYEE_TYPES, isTakenBy } from '@/data/identity-create';
import type { EditableProfile } from '@/data/identity-edits';
import { CustomAttributeFields, customValueErrors } from './CustomAttributeFields';
import { lowercaseEmailNote } from './emailNote';
import { identityFieldOptions, snap, snapHint } from './identityFieldOptions';

export interface EditUserIdentityValues extends EditableProfile {
  /** First and last name joined, as the row stores it. */
  name: string;
  email: string;
  jobTitle: string;
  department: string;
  /** Empty string: no manager. */
  managerId: string;
  /** Custom attribute values, by attribute id. */
  custom: CustomValues;
}

interface FormValues extends Omit<EditUserIdentityValues, 'name'> {
  firstName: string;
  lastName: string;
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** "Priya Sharma" → first "Priya", last "Sharma"; everything after the first word is the last name. */
function splitName(name: string): { firstName: string; lastName: string } {
  const [first = '', ...rest] = name.trim().split(/\s+/);
  return { firstName: first, lastName: rest.join(' ') };
}

/**
 * Edit one user identity's profile: the same fields, in the same order, as Add User Identity,
 * so the record an admin created is the record they can correct. Status and access are not
 * here: those change through lifecycle events, not by typing over them.
 */
export function EditUserIdentityDrawer({
  open,
  identity,
  profile,
  managerId,
  people,
  managerOptions,
  customAttributes = [],
  customValues = {},
  onClose,
  onSave,
}: {
  open: boolean;
  identity: UserIdentityRow | null;
  /** Username and HR attributes as currently shown, edits included. */
  profile: EditableProfile | null;
  managerId?: string;
  /** The workforce: the values already in use, offered as suggestions. */
  people: UserIdentityRow[];
  /** Everyone who can be a manager; the person being edited is left out by the caller. */
  managerOptions: { value: string; label: string }[];
  /** The tenant's custom attributes, and this person's values for them. */
  customAttributes?: CustomAttribute[];
  customValues?: CustomValues;
  onClose: () => void;
  onSave: (values: EditUserIdentityValues) => void;
}) {
  const [v, setV] = React.useState<FormValues>({
    firstName: '',
    lastName: '',
    email: '',
    username: '',
    employeeId: '',
    employeeType: '',
    jobTitle: '',
    department: '',
    location: '',
    company: '',
    managerId: '',
    custom: {},
  });
  const [touched, setTouched] = React.useState(false);
  const [customOpen, setCustomOpen] = React.useState(false);
  const options = React.useMemo(() => identityFieldOptions(people), [people]);

  // Re-seed from the record each time the drawer opens for someone.
  React.useEffect(() => {
    if (!open || !identity) return;
    setV({
      ...splitName(identity.name),
      email: identity.email,
      username: profile?.username ?? '',
      employeeId: profile?.employeeId ?? '',
      employeeType: profile?.employeeType ?? '',
      jobTitle: identity.jobTitle,
      department: identity.department,
      location: profile?.location ?? '',
      company: profile?.company ?? '',
      managerId: managerId ?? '',
      custom: { ...customValues },
    });
    setTouched(false);
    setCustomOpen(false);
    // customValues is read fresh on open; a new object each render must not re-seed mid-edit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, identity, managerId]);

  const set = (patch: Partial<FormValues>) => setV((cur) => ({ ...cur, ...patch }));
  const external = identity?.kind === 'external';

  const otherEmails = React.useMemo(
    () => people.filter((p) => p.id !== identity?.id).map((p) => p.email),
    [people, identity],
  );
  const errors = {
    firstName: !v.firstName.trim() ? 'Enter a first name.' : undefined,
    lastName: !v.lastName.trim() ? 'Enter a last name.' : undefined,
    email: !v.email.trim()
      ? 'Enter an email.'
      : !EMAIL.test(v.email.trim())
        ? 'Enter a valid email, e.g. priya.sharma@acme.com.'
        : isTakenBy(v.email, otherEmails)
          ? 'A user identity already uses this email.'
          : undefined,
    username: !v.username.trim() ? 'Enter a username.' : undefined,
  };
  const customInvalid = Object.keys(customValueErrors(customAttributes, v.custom)).length > 0;
  const invalid = Object.values(errors).some(Boolean) || customInvalid;
  const show = (key: keyof typeof errors) => (touched ? errors[key] : undefined);

  // What the collapsed Custom Attributes card says without opening.
  const customFilled = customAttributes.filter((a) => (v.custom[a.id] ?? '').trim()).length;
  const customRequired = customAttributes.filter((a) => a.required).length;
  const customSummary = [`${customFilled} of ${customAttributes.length} filled`, customRequired ? `${customRequired} required` : null]
    .filter(Boolean)
    .join(' · ');

  const save = () => {
    setTouched(true);
    // A required attribute left empty must be seen: open the collapsed card.
    if (customInvalid) setCustomOpen(true);
    if (invalid) return;
    const { firstName, lastName, ...rest } = v;
    onSave({
      ...rest,
      name: `${firstName.trim()} ${lastName.trim()}`,
      email: v.email.trim().toLowerCase(),
      username: v.username.trim(),
      employeeId: v.employeeId.trim(),
      jobTitle: snap(v.jobTitle, options.jobTitles),
      department: snap(v.department, options.departments),
      location: snap(v.location, options.locations),
      company: snap(v.company, options.companies),
    });
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={identity ? `Edit ${identity.name}` : 'Edit User Identity'}
      subtitle="Corrects the profile when the HR record is wrong or behind."
      icon={<EditOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={touched && invalid}>
            Save Changes
          </Button>
        </>
      }
    >
      {/* The fields of Add User Identity, in its order, then the custom attributes card. */}
      <div className="flex flex-col gap-4">
        <div className="grid grid-cols-2 gap-4">
          <Input label="First Name" required value={v.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="Enter first name e.g. Priya" error={show('firstName')} fullWidth />
          <Input label="Last Name" required value={v.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Enter last name e.g. Sharma" error={show('lastName')} fullWidth />
        </div>
        <Input
          label="Email"
          required
          type="email"
          value={v.email}
          onChange={(e) => set({ email: e.target.value })}
          placeholder="Enter work email e.g. priya.sharma@acme.com"
          error={show('email')}
          helperText={lowercaseEmailNote(v.email)}
          fullWidth
        />
        <Input
          label="Username"
          required
          value={v.username}
          onChange={(e) => set({ username: e.target.value })}
          placeholder="Enter username e.g. priya.sharma"
          error={show('username')}
          fullWidth
        />
        {/* An external is not an employee: no employee ID or type. */}
        {!external && (
          <div className="grid grid-cols-2 gap-4">
            <Input label="Employee ID" value={v.employeeId} onChange={(e) => set({ employeeId: e.target.value })} placeholder="Enter ID e.g. EMP-1042" fullWidth />
            <Select label="Employee Type" placeholder="Select employee type" options={EMPLOYEE_TYPES.map((t) => ({ value: t, label: t }))} value={v.employeeType} onChange={(employeeType) => set({ employeeType })} />
          </div>
        )}
        <Combobox label="Job Title" value={v.jobTitle} onChange={(jobTitle) => set({ jobTitle })} options={options.jobTitles} placeholder="Select or enter job title e.g. Data Engineer" helperText={snapHint(v.jobTitle, options.jobTitles)} />
        <div className="grid grid-cols-2 gap-4">
          <Combobox label="Department" value={v.department} onChange={(department) => set({ department })} options={options.departments} placeholder="Select department" helperText={snapHint(v.department, options.departments)} />
          <Combobox label="Location" value={v.location} onChange={(location) => set({ location })} options={options.locations} placeholder="Select location" helperText={snapHint(v.location, options.locations)} />
        </div>
        <Combobox label="Company" value={v.company} onChange={(company) => set({ company })} options={options.companies} placeholder="Select company" />
        {/* An external has a sponsor, set on External Identities, not a manager. */}
        {!external && (
          <Select
            label="Manager"
            placeholder="Select manager"
            options={managerOptions}
            value={v.managerId}
            onChange={(id) => set({ managerId: id })}
          />
        )}
        {customAttributes.length ? (
          <FormSection
            title="Custom Attributes"
            collapsible
            summary={customSummary}
            open={customOpen}
            onOpenChange={setCustomOpen}
          >
            <CustomAttributeFields
              attributes={customAttributes}
              values={v.custom}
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
