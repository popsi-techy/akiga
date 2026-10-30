'use client';

import * as React from 'react';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import {
  Button,
  DataTable,
  FileAttachmentField,
  Modal,
  RadioCardGroup,
  StatusChip,
  Stepper,
  Switch,
  type Column,
  type FileAttachment,
} from '@ds/components';
import { createUserIdentity } from '@/data/identity-create';
import { setAccountIdentity } from '@/data/app-accounts-store';
import { listAppAccounts, listBusinessRoleRows, listTechnicalRoleRows, listWorkforceIdentities } from '@/data/directory';

type ImportType = 'identities' | 'accounts' | 'business-roles' | 'technical-roles';

const TYPES: { value: ImportType; label: string; description: string; icon: React.ReactNode; columns: string[]; sample: string[] }[] = [
  {
    value: 'identities',
    label: 'User Identities',
    description: 'Create workforce user identities, one per row.',
    icon: <PersonAddAltOutlined />,
    columns: ['first_name', 'last_name', 'email', 'username', 'employee_id', 'employee_type', 'job_title', 'department', 'location', 'manager_email'],
    sample: ['Priya,Sharma,priya.sharma@acme.com,priya.sharma,EMP-1120,Full-time,Engineering Manager,Engineering,Bangalore,henry.taylor@acme.com'],
  },
  {
    value: 'accounts',
    label: 'Identity to App Account',
    description: 'Link existing app accounts to their owners, so they stop being orphans.',
    icon: <LinkOutlined />,
    columns: ['identity_email', 'application', 'account_name'],
    sample: ['marcus.lee@acme.com,Okta,svc-okta-provisioning'],
  },
  {
    value: 'business-roles',
    label: 'Identity to Business Role',
    description: 'Assign business roles to existing user identities.',
    icon: <BusinessOutlined />,
    columns: ['identity_email', 'business_role'],
    sample: ['emily.davis@acme.com,Employee'],
  },
  {
    value: 'technical-roles',
    label: 'Identity to Technical Role',
    description: 'Assign technical roles to existing user identities.',
    icon: <LaptopOutlined />,
    columns: ['identity_email', 'technical_role'],
    sample: ['frank.wilson@acme.com,Developer'],
  },
];

const STEPS = [{ label: 'What to Import' }, { label: 'Upload File' }, { label: 'Review' }];
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const textOf = (file: FileAttachment) => atob(file.dataUrl.slice(file.dataUrl.indexOf(',') + 1));

interface ParsedRow {
  id: string;
  line: number;
  summary: string;
  error?: string;
  apply: () => void;
}

/** Parse and check every row against what exists, so problems show before anything changes. */
function parse(type: ImportType, text: string): ParsedRow[] | 'bad-header' {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const head = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const spec = TYPES.find((t) => t.value === type)!;
  const required = type === 'identities' ? ['first_name', 'last_name', 'email'] : spec.columns.filter((c) => c !== 'application');
  if (required.some((c) => !head.includes(c))) return 'bad-header';
  const people = listWorkforceIdentities();
  const byEmail = new Map(people.map((p) => [p.email.toLowerCase(), p]));
  const seen = new Set<string>();
  return lines.slice(1).map((line, i) => {
    const cols = line.split(',');
    const at = (k: string) => cols[head.indexOf(k)]?.trim() ?? '';
    const row = { id: `r${i}`, line: i + 2 };
    if (type === 'identities') {
      const email = at('email');
      const name = `${at('first_name')} ${at('last_name')}`.trim();
      const error = !at('first_name') || !at('last_name')
        ? 'First and last name are required.'
        : !EMAIL.test(email)
          ? 'Email is not valid.'
          : byEmail.has(email.toLowerCase()) || seen.has(email.toLowerCase())
            ? 'A user identity already uses this email.'
            : undefined;
      seen.add(email.toLowerCase());
      const manager = byEmail.get(at('manager_email').toLowerCase());
      return {
        ...row,
        summary: `${name || '—'} · ${email || '—'}`,
        error,
        apply: () =>
          createUserIdentity({
            firstName: at('first_name'),
            lastName: at('last_name'),
            email,
            username: at('username') || email.split('@')[0],
            employeeId: at('employee_id'),
            employeeType: at('employee_type') || 'Full-time',
            jobTitle: at('job_title'),
            department: at('department'),
            location: at('location'),
            managerId: manager?.id,
            consoleAccess: ['endUser'],
            sendInvite: false,
          }),
      };
    }
    const person = byEmail.get(at('identity_email').toLowerCase());
    if (type === 'accounts') {
      const account = listAppAccounts().find(
        (a) => a.accountName.toLowerCase() === at('account_name').toLowerCase() && (!at('application') || a.applicationName.toLowerCase() === at('application').toLowerCase()),
      );
      return {
        ...row,
        summary: `${at('account_name') || '—'} → ${person?.name ?? at('identity_email')}`,
        error: !person ? 'No workforce user identity has this email.' : !account ? 'No app account with this name.' : undefined,
        apply: () => account && person && setAccountIdentity(account.id, person.id),
      };
    }
    const roleKey = type === 'business-roles' ? 'business_role' : 'technical_role';
    const roles = type === 'business-roles' ? listBusinessRoleRows() : listTechnicalRoleRows();
    const role = roles.find((r) => r.name.toLowerCase() === at(roleKey).toLowerCase());
    return {
      ...row,
      summary: `${at(roleKey) || '—'} → ${person?.name ?? at('identity_email')}`,
      error: !person ? 'No workforce user identity has this email.' : !role ? 'No role with this name.' : undefined,
      apply: () => undefined,
    };
  });
}

/**
 * Import via CSV, in three steps instead of one modal with a hidden dropdown.
 *
 * 1. **What to Import** — the four imports as cards that say what each does; the title follows
 *    the choice rather than always saying "User Identities".
 * 2. **Upload File** — the columns that import expects and its own sample. The onboarding-email
 *    switch appears only for imports that create people.
 * 3. **Review** — every row checked against what exists before anything changes, with the
 *    reason a row will be skipped. Import applies only the rows that are ready.
 */
export function ImportIdentitiesCsvModal({ open, onClose, onImported }: { open: boolean; onClose: () => void; onImported: (message: string) => void }) {
  const [step, setStep] = React.useState(0);
  const [type, setType] = React.useState<ImportType>('identities');
  const [files, setFiles] = React.useState<FileAttachment[]>([]);
  const [rows, setRows] = React.useState<ParsedRow[] | 'bad-header' | null>(null);
  const [sendEmail, setSendEmail] = React.useState(false);
  React.useEffect(() => {
    if (!open) return;
    setStep(0);
    setType('identities');
    setFiles([]);
    setRows(null);
    setSendEmail(false);
  }, [open]);

  const spec = TYPES.find((t) => t.value === type)!;
  const parsed = Array.isArray(rows) ? rows : [];
  const ready = parsed.filter((r) => !r.error);
  const fileError = rows === 'bad-header' ? `The header must include: ${spec.columns.join(', ')}.` : rows && parsed.length === 0 ? 'The file has no rows under its header.' : undefined;

  const downloadSample = () => {
    const url = URL.createObjectURL(new Blob([`${spec.columns.join(',')}\n${spec.sample.join('\n')}\n`], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${spec.value}-sample.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const runImport = () => {
    // Role assignments have no store in this prototype yet: the rows are checked, not applied.
    if (type === 'business-roles' || type === 'technical-roles') {
      onImported(`${ready.length} role assignment${ready.length === 1 ? '' : 's'} checked. Role imports are previewed only in this prototype.`);
      return;
    }
    ready.forEach((r) => r.apply());
    const noun = type === 'identities' ? 'user identit' : type === 'accounts' ? 'account link' : 'role assignment';
    const plural = type === 'identities' ? (ready.length === 1 ? 'y' : 'ies') : ready.length === 1 ? '' : 's';
    onImported(`${ready.length} ${noun}${plural} imported${parsed.length > ready.length ? `; ${parsed.length - ready.length} skipped` : ''}.`);
  };

  const columns: Column<ParsedRow>[] = [
    { id: 'line', header: 'Row', width: 64, value: (r) => r.line, render: (r) => <span className="tabular-nums text-text-tertiary">{r.line}</span> },
    { id: 'summary', header: 'Contents', value: (r) => r.summary },
    {
      id: 'status',
      header: 'Status',
      width: 260,
      wrap: true,
      value: (r) => (r.error ? 1 : 0),
      render: (r) =>
        r.error ? (
          <span className="flex flex-col gap-1">
            <StatusChip intent="danger" label="Skipped" />
            <span className="text-caption text-text-secondary">{r.error}</span>
          </span>
        ) : (
          <StatusChip intent="success" label="Ready" />
        ),
    },
  ];

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Import ${spec.label} via CSV`}
      width={720}
      footer={
        <>
          {step > 0 ? (
            <Button variant="secondary" onClick={() => setStep(step - 1)}>
              Back
            </Button>
          ) : (
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
          )}
          {step === 0 && <Button onClick={() => setStep(1)}>Continue</Button>}
          {step === 1 && (
            <Button onClick={() => setStep(2)} disabled={!parsed.length}>
              Review {parsed.length ? `${parsed.length} Row${parsed.length === 1 ? '' : 's'}` : 'Rows'}
            </Button>
          )}
          {step === 2 && (
            <Button onClick={runImport} disabled={!ready.length}>
              Import {ready.length} Row{ready.length === 1 ? '' : 's'}
            </Button>
          )}
        </>
      }
    >
      <div className="space-y-5">
        <Stepper steps={STEPS.map((s, i) => ({ ...s, complete: i < step }))} current={step} showBack={false} />

        {step === 0 && (
          <RadioCardGroup
            ariaLabel="What to import"
            columns={2}
            value={type}
            onChange={(v) => {
              setType(v as ImportType);
              setFiles([]);
              setRows(null);
            }}
            options={TYPES.map((t) => ({ value: t.value, label: t.label, description: t.description, icon: t.icon }))}
          />
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="flex min-h-[148px] flex-col">
              <FileAttachmentField
                label=""
                kinds={['csv']}
                maxFiles={1}
                fill
                files={files}
                onChange={(next) => {
                  setFiles(next);
                  const file = next.find((f) => f.dataUrl);
                  setRows(file ? parse(type, textOf(file)) : null);
                }}
                error={fileError}
              />
            </div>
            <div className="flex items-start justify-between gap-4 rounded-md bg-subtle px-4 py-3">
              <span className="min-w-0">
                <span className="block text-body-sm-medium text-text-primary">Columns</span>
                <span className="block text-caption text-text-secondary">{spec.columns.join(', ')}</span>
              </span>
              <span className="shrink-0">
                <Button variant="secondary" size="sm" startIcon={<FileDownloadOutlined />} onClick={downloadSample}>
                  Download Sample CSV
                </Button>
              </span>
            </div>
            {type === 'identities' ? (
              <div className="flex items-start justify-between gap-4 rounded-md bg-subtle px-4 py-3">
                <span className="min-w-0">
                  <span className="block text-body-sm-medium text-text-primary">Send an onboarding email</span>
                  <span className="block text-caption text-text-secondary">Each new user identity gets a link to set their password.</span>
                </span>
                <Switch checked={sendEmail} onChange={(_, on) => setSendEmail(on)} aria-label="Send an onboarding email" />
              </div>
            ) : null}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <StatusChip intent="success" dot={false} label={`${ready.length} ready`} />
              {parsed.length > ready.length ? <StatusChip intent="danger" dot={false} label={`${parsed.length - ready.length} will be skipped`} /> : null}
            </div>
            <div className="h-[300px]">
              <DataTable fillHeight layout="fixed" columns={columns} rows={parsed} emptyTitle="No Rows" emptyMessage="The file has no rows to import." />
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}

export default ImportIdentitiesCsvModal;
