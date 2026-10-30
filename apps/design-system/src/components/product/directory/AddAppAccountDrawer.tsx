'use client';

import * as React from 'react';
import PersonOutline from '@mui/icons-material/PersonOutline';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Button, Drawer, Input, Select, SettingsRow, Tooltip } from '@ds/components';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import { FormSection } from '@ds/components';
import { listCustomAttributes } from '@/data/custom-attributes';
import { getCustomValues, setCustomValues, type CustomValues } from '@/data/custom-attribute-values';
import { CustomAttributeFields, customValueErrors } from './CustomAttributeFields';
import {
  APP_ACCOUNT_STATUSES,
  APP_ACCOUNT_TYPES,
  createAppAccount,
  updateAppAccount,
  type AppAccountStatus,
  type AppAccountType,
} from '@/data/app-accounts-store';
import { listApplications } from '@/data/directory';

function FieldHint({ text }: { text: string }) {
  return (
    <Tooltip title={text}>
      <span tabIndex={0} aria-label={text} className="inline-flex text-icon">
        <InfoOutlined sx={{ fontSize: 16 }} aria-hidden />
      </span>
    </Tooltip>
  );
}

const Required = () => (
  <span aria-hidden className="text-danger">
    *
  </span>
);

/** An account as the form edits it. */
export interface AppAccountDraft {
  id: string;
  accountName: string;
  email: string;
  firstName: string;
  lastName: string;
  accountType: AppAccountType;
  status: AppAccountStatus;
}

/**
 * Add App Account — and Edit, filled with the account as it stands.
 *
 * Kept to the attributes an admin needs to record a login: username, email and the person's
 * name as fields, then the account's type and its application as grey setting rows (the same
 * pattern as the entitlement form). Anything richer comes from the connector, not from typing.
 *
 * Opened from an application, the Application row is locked to it. Opened from the global App
 * Accounts page there is no application yet, so the row is a required choice — and when
 * editing, it is always the account's own: an account never moves between applications.
 */
export function AddAppAccountDrawer({
  open,
  applicationId,
  applicationName,
  onClose,
  onCreated,
  editing,
}: {
  open: boolean;
  /** Lock the account to this application. Omit on the global page to let the admin choose. */
  applicationId?: string;
  applicationName?: string;
  onClose: () => void;
  /** Called with the account's id after it is created — or saved, when editing. */
  onCreated: (id: string) => void;
  /** Edit this account instead of creating one. */
  editing?: AppAccountDraft;
}) {
  const [username, setUsername] = React.useState('');
  const [email, setEmail] = React.useState('');
  const [firstName, setFirstName] = React.useState('');
  const [lastName, setLastName] = React.useState('');
  const [accountType, setAccountType] = React.useState<AppAccountType | ''>('');
  const [status, setStatus] = React.useState<AppAccountStatus>('Active');
  const [chosenAppId, setChosenAppId] = React.useState('');
  const [touched, setTouched] = React.useState(false);
  // The tenant's custom attributes apply to accounts too; values start from what is saved.
  const customAttributes = React.useMemo(() => (open ? listCustomAttributes() : []), [open]);
  const [custom, setCustom] = React.useState<CustomValues>({});
  const apps = React.useMemo(() => (applicationId ? [] : listApplications()), [applicationId, open]);

  React.useEffect(() => {
    if (!open) return;
    setUsername(editing?.accountName ?? '');
    setEmail(editing?.email ?? '');
    setFirstName(editing?.firstName ?? '');
    setLastName(editing?.lastName ?? '');
    setAccountType(editing?.accountType ?? '');
    setStatus(editing?.status ?? 'Active');
    setChosenAppId('');
    setTouched(false);
    setCustom(editing ? getCustomValues('account', editing.id) : {});
  }, [open, editing?.id]);

  const req = (v: string, msg: string) => (touched && !v.trim() ? msg : undefined);
  const emailError = req(email, 'Enter an email.');
  const firstError = req(firstName, 'Enter a first name.');
  const lastError = req(lastName, 'Enter a last name.');
  const typeError = touched && !accountType ? 'Select an account type.' : undefined;
  const appId = applicationId || chosenAppId;
  const appName = applicationName ?? apps.find((a) => a.id === chosenAppId)?.name ?? '';
  const appError = touched && !appId ? 'Select an application.' : undefined;

  const save = () => {
    setTouched(true);
    if (!email.trim() || !firstName.trim() || !lastName.trim() || !accountType || !appId) return;
    if (Object.keys(customValueErrors(customAttributes, custom)).length) return;
    // The username names the login; without one, the email does.
    const accountName = username.trim() || email.trim();
    if (editing) {
      updateAppAccount(editing.id, { accountName, email, firstName, lastName, accountType, status });
      setCustomValues('account', editing.id, custom);
      onCreated(editing.id);
      return;
    }
    const created = createAppAccount({
      accountName,
      email,
      firstName,
      lastName,
      accountType,
      status,
      applicationId: appId,
      identityId: null,
    });
    setCustomValues('account', created.id, custom);
    onCreated(created.id);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<PersonOutline sx={{ fontSize: 22 }} />}
      title={editing ? 'Edit App Account' : 'Add App Account'}
      subtitle={
        editing
          ? `Change how this account is recorded in ${appName}.`
          : appName
            ? `Record an account that exists in ${appName}.`
            : 'Record an account that exists in an application.'
      }
      width={520}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>{editing ? 'Save App Account' : 'Create App Account'}</Button>
        </>
      }
    >
      <div className="space-y-5">
        <Input
          label="Username"
          placeholder="Enter the username e.g. priya.sharma"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
        />
        <Input
          label="Email"
          required
          placeholder="Enter the email e.g. priya.sharma@acme.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          error={emailError}
        />
        <div className="grid grid-cols-2 gap-4">
          <Input
            label="First Name"
            required
            placeholder="Enter first name e.g. Priya"
            value={firstName}
            onChange={(e) => setFirstName(e.target.value)}
            error={firstError}
          />
          <Input
            label="Last Name"
            required
            placeholder="Enter last name e.g. Sharma"
            value={lastName}
            onChange={(e) => setLastName(e.target.value)}
            error={lastError}
          />
        </div>

        <SettingsRow
          surface="subtle"
          title="Account Type"
          titleAdornment={
            <>
              <Required />
              <FieldHint text="A person's login, a non-human service login, or an elevated (privileged) one." />
            </>
          }
        >
          <div className="w-56">
            <Select
              ariaLabel="Account Type"
              required
              placeholder="Select account type"
              value={accountType}
              onChange={(v) => setAccountType(v as AppAccountType)}
              error={typeError}
              options={APP_ACCOUNT_TYPES.map((t) => ({ value: t, label: t }))}
            />
          </div>
        </SettingsRow>

        <SettingsRow
          surface="subtle"
          title="Status"
          titleAdornment={<FieldHint text="Active accounts can sign in to the application; disabled ones cannot." />}
        >
          <div className="w-56">
            <Select
              ariaLabel="Status"
              value={status}
              onChange={(v) => setStatus(v as AppAccountStatus)}
              options={APP_ACCOUNT_STATUSES.map((s) => ({ value: s, label: s }))}
            />
          </div>
        </SettingsRow>

        <SettingsRow
          surface="subtle"
          title="Application"
          titleAdornment={
            <>
              <Required />
              <FieldHint text="The application this account belongs to." />
            </>
          }
        >
          <div className="w-56">
            {applicationId ? (
              <Select
                ariaLabel="Application"
                value={applicationId}
                onChange={() => undefined}
                disabled
                // The account's own application, always — an account cannot move between apps.
                options={[{ value: applicationId, label: applicationName ?? '' }]}
              />
            ) : (
              <Select
                ariaLabel="Application"
                required
                placeholder="Select application"
                value={chosenAppId}
                onChange={setChosenAppId}
                error={appError}
                options={apps.map((a) => ({ value: a.id, label: a.name }))}
              />
            )}
          </div>
        </SettingsRow>
        {customAttributes.length ? (
          <FormSection title="Custom Attributes" icon={<TuneOutlined sx={{ fontSize: 18 }} />} spaced hint="Defined in System Settings › Custom Attributes. They apply to accounts as well as user identities.">
            <CustomAttributeFields attributes={customAttributes} values={custom} onChange={setCustom} showErrors={touched} />
          </FormSection>
        ) : null}
      </div>
    </Drawer>
  );
}

export default AddAppAccountDrawer;
