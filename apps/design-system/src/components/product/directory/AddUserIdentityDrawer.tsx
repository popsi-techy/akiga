'use client';

import * as React from 'react';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import ApartmentOutlined from '@mui/icons-material/ApartmentOutlined';
import DashboardCustomizeOutlined from '@mui/icons-material/DashboardCustomizeOutlined';
import KeyOutlined from '@mui/icons-material/KeyOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import { Button, Checkbox, Combobox, Drawer, FormSection, Input, Select, Switch } from '@ds/components';
import { CONSOLE_ACCESS, EMPLOYEE_TYPES, createUserIdentity, isTakenBy, type ConsoleAccess } from '@/data/identity-create';
import type { UserIdentityRow } from '@/data/directory';
import { identityProfile } from '@/data/identity-profile';
import { listCustomAttributes } from '@/data/custom-attributes';
import { setCustomValues, type CustomValues } from '@/data/custom-attribute-values';
import { CustomAttributeFields, customValueErrors } from './CustomAttributeFields';
import { lowercaseEmailNote } from './emailNote';

interface Values {
  firstName: string;
  lastName: string;
  email: string;
  username: string;
  employeeId: string;
  employeeType: string;
  jobTitle: string;
  department: string;
  location: string;
  company: string;
  managerId: string;
  consoleAccess: ConsoleAccess[];
  sendInvite: boolean;
}

const EMPTY: Values = {
  firstName: '',
  lastName: '',
  email: '',
  username: '',
  employeeId: '',
  employeeType: 'Full-time',
  jobTitle: '',
  department: '',
  location: '',
  company: 'Acme Corp',
  managerId: '',
  consoleAccess: ['endUser'],
  sendInvite: true,
};

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Unique, sorted, non-empty — the suggestions a field offers. */
const suggest = (values: (string | undefined)[]) =>
  Array.from(new Set(values.map((v) => v?.trim()).filter(Boolean) as string[])).sort((a, b) => a.localeCompare(b)).map((value) => ({ value }));

/**
 * What a typed value becomes on save: the existing spelling when it matches one ignoring case,
 * so "pune" joins "Pune" instead of starting a second location that splits peer groups and
 * birthright criteria.
 */
const snap = (typed: string, existing: { value: string }[]) => {
  const t = typed.trim();
  return existing.find((o) => o.value.toLowerCase() === t.toLowerCase())?.value ?? t;
};

/**
 * Add User Identity — the form in the order an admin knows the facts: who the person is, where
 * they sit in the organization (with a manager, which certifications route to), which consoles
 * they can open, and how they first sign in.
 *
 * Organization fields suggest the values already in use and snap to their spelling, so free text
 * cannot fork a department or a location. Username follows the email until it is edited.
 * "Select Role" became Console Access: End User is everyone's floor, Reviewer and Admin add to it.
 */
export function AddUserIdentityDrawer({
  open,
  onClose,
  onCreated,
  people,
}: {
  open: boolean;
  onClose: () => void;
  onCreated: (id: string, name: string) => void;
  /** The current workforce: managers to pick from, and the values already in use. */
  people: UserIdentityRow[];
}) {
  const [v, setV] = React.useState<Values>(EMPTY);
  const [custom, setCustom] = React.useState<CustomValues>({});
  const customAttributes = React.useMemo(() => (open ? listCustomAttributes() : []), [open]);
  const [usernameEdited, setUsernameEdited] = React.useState(false);
  const [touched, setTouched] = React.useState(false);
  React.useEffect(() => {
    if (!open) return;
    setV(EMPTY);
    setCustom({});
    setUsernameEdited(false);
    setTouched(false);
  }, [open]);
  const set = (patch: Partial<Values>) => setV((cur) => ({ ...cur, ...patch }));

  const options = React.useMemo(() => {
    const profiles = people.map((p) => identityProfile(p.id));
    return {
      jobTitles: suggest(people.map((p) => p.jobTitle)),
      departments: suggest(people.map((p) => p.department)),
      locations: suggest(profiles.map((p) => p?.location)),
      companies: suggest(['Acme Corp', 'Acme International', 'Acme Labs']),
      managers: [...people]
        .sort((a, b) => a.name.localeCompare(b.name))
        .map((p) => ({ value: p.id, label: p.jobTitle ? `${p.name} · ${p.jobTitle}` : p.name })),
    };
  }, [people]);

  const existingEmails = React.useMemo(() => people.map((p) => p.email), [people]);
  const errors = {
    firstName: !v.firstName.trim() ? 'Enter a first name.' : undefined,
    lastName: !v.lastName.trim() ? 'Enter a last name.' : undefined,
    email: !v.email.trim()
      ? 'Enter an email.'
      : !EMAIL.test(v.email.trim())
        ? 'Enter a valid email, e.g. priya.sharma@acme.com.'
        : isTakenBy(v.email, existingEmails)
          ? 'A user identity already uses this email.'
          : undefined,
    username: !v.username.trim() ? 'Enter a username.' : undefined,
  };
  const invalid = Object.values(errors).some(Boolean) || Object.keys(customValueErrors(customAttributes, custom)).length > 0;
  const show = (key: keyof typeof errors) => (touched ? errors[key] : undefined);

  const create = () => {
    setTouched(true);
    if (invalid) return;
    const created = createUserIdentity({
      ...v,
      jobTitle: snap(v.jobTitle, options.jobTitles),
      department: snap(v.department, options.departments),
      location: snap(v.location, options.locations),
      company: snap(v.company, options.companies),
    });
    setCustomValues('identity', created.id, custom);
    onCreated(created.id, `${created.firstName} ${created.lastName}`);
  };

  const snapHint = (typed: string, existing: { value: string }[]) => {
    const match = snap(typed, existing);
    return typed.trim() && match !== typed.trim() ? `Saved as “${match}”, the spelling already in use.` : undefined;
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title="Add User Identity"
      subtitle="Create a workforce user identity by hand, when the HR system has not sent it yet."
      icon={<PersonAddAltOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={create} disabled={touched && invalid}>
            Add User Identity
          </Button>
        </>
      }
    >
      <div className="flex flex-col">
        <FormSection title="Identity" icon={<BadgeOutlined sx={{ fontSize: 18 }} />}>
          <div className="grid grid-cols-2 gap-4">
            <Input label="First Name" required value={v.firstName} onChange={(e) => set({ firstName: e.target.value })} placeholder="Enter first name e.g. Priya" error={show('firstName')} fullWidth />
            <Input label="Last Name" required value={v.lastName} onChange={(e) => set({ lastName: e.target.value })} placeholder="Enter last name e.g. Sharma" error={show('lastName')} fullWidth />
          </div>
          <Input
            label="Email"
            required
            type="email"
            value={v.email}
            onChange={(e) => {
              const email = e.target.value;
              // Username follows the email's local part until someone edits it.
              set(usernameEdited ? { email } : { email, username: email.split('@')[0] ?? '' });
            }}
            placeholder="Enter work email e.g. priya.sharma@acme.com"
            helperText={lowercaseEmailNote(v.email)}
            error={show('email')}
            fullWidth
          />
          <Input
            label="Username"
            required
            value={v.username}
            onChange={(e) => {
              setUsernameEdited(true);
              set({ username: e.target.value });
            }}
            placeholder="Enter username e.g. priya.sharma"
            helperText={usernameEdited ? undefined : 'Filled from the email. Change it if their sign-in name differs.'}
            error={show('username')}
            fullWidth
          />
        </FormSection>

        <FormSection title="Organization" icon={<ApartmentOutlined sx={{ fontSize: 18 }} />} spaced hint="Peer groups and birthright policies read these fields, so they pick from the values already in use.">
          <div className="grid grid-cols-2 gap-4">
            <Input label="Employee ID" value={v.employeeId} onChange={(e) => set({ employeeId: e.target.value })} placeholder="Enter ID e.g. EMP-1042" fullWidth />
            <Select label="Employee Type" options={EMPLOYEE_TYPES.map((t) => ({ value: t, label: t }))} value={v.employeeType} onChange={(employeeType) => set({ employeeType })} />
          </div>
          <Combobox label="Job Title" value={v.jobTitle} onChange={(jobTitle) => set({ jobTitle })} options={options.jobTitles} placeholder="Select or enter job title e.g. Data Engineer" helperText={snapHint(v.jobTitle, options.jobTitles)} />
          <div className="grid grid-cols-2 gap-4">
            <Combobox label="Department" value={v.department} onChange={(department) => set({ department })} options={options.departments} placeholder="Select department" helperText={snapHint(v.department, options.departments)} />
            <Combobox label="Location" value={v.location} onChange={(location) => set({ location })} options={options.locations} placeholder="Select location" helperText={snapHint(v.location, options.locations)} />
          </div>
          <Combobox label="Company" value={v.company} onChange={(company) => set({ company })} options={options.companies} placeholder="Select company" />
          <Select
            label="Manager"
            placeholder="Select manager"
            options={options.managers}
            value={v.managerId}
            onChange={(managerId) => set({ managerId })}
            helperText="Reviews this person's access in manager certifications and approves their requests."
          />
        </FormSection>

        <FormSection title="Console Access" icon={<DashboardCustomizeOutlined sx={{ fontSize: 18 }} />} spaced hint="Which dashboards this person can open. Everyone can use End User; Reviewer and Admin add to it.">
          <div className="flex flex-col gap-3">
            {CONSOLE_ACCESS.map((c) => {
              const floor = c.value === 'endUser';
              const checked = floor || v.consoleAccess.includes(c.value);
              return (
                <label key={c.value} className={['flex items-start gap-3 rounded-md border border-border px-3 py-2.5', floor ? 'bg-subtle' : 'cursor-pointer bg-surface hover:border-border-strong'].join(' ')}>
                  <span className="pt-0.5">
                    <Checkbox
                      checked={checked}
                      disabled={floor}
                      ariaLabel={c.label}
                      onChange={(on) => set({ consoleAccess: on ? [...v.consoleAccess, c.value] : v.consoleAccess.filter((x) => x !== c.value) })}
                    />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-body-sm-medium text-text-primary">
                      {c.label}
                      {floor ? <span className="text-text-tertiary"> · Always included</span> : null}
                    </span>
                    <span className="block text-caption text-text-secondary">{c.description}</span>
                  </span>
                </label>
              );
            })}
          </div>
        </FormSection>

        {customAttributes.length ? (
          <FormSection title="Custom Attributes" icon={<TuneOutlined sx={{ fontSize: 18 }} />} spaced hint="Defined in System Settings › Custom Attributes.">
            <CustomAttributeFields attributes={customAttributes} values={custom} onChange={setCustom} showErrors={touched} />
          </FormSection>
        ) : null}

        <FormSection title="First Sign-In" icon={<KeyOutlined sx={{ fontSize: 18 }} />} spaced>
          <div className="flex items-start justify-between gap-4 rounded-md bg-subtle px-3 py-3">
            <span className="min-w-0">
              <span className="block text-body-sm-medium text-text-primary">Email a link to set their password</span>
              <span className="block text-caption text-text-secondary">
                {v.sendInvite ? 'They choose a password from the email. Nobody else ever knows it.' : 'They sign in through single sign-on, so no password email is sent.'}
              </span>
            </span>
            <Switch checked={v.sendInvite} onChange={(_, on) => set({ sendInvite: on })} aria-label="Email a link to set their password" />
          </div>
        </FormSection>
      </div>
    </Drawer>
  );
}

export default AddUserIdentityDrawer;
