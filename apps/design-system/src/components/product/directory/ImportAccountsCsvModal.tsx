'use client';

import * as React from 'react';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Button, FileAttachmentField, Modal, Select, SettingsRow, Switch, Tooltip, type FileAttachment } from '@ds/components';
import { APP_ACCOUNT_TYPES, createAppAccount, type AppAccountType } from '@/data/app-accounts-store';
import { listApplications } from '@/data/directory';

const COLUMNS = ['username', 'email', 'first_name', 'last_name', 'type'];
const SAMPLE = `${COLUMNS.join(',')}
priya.sharma,priya.sharma@acme.com,Priya,Sharma,User
svc-backup,svc-backup@acme.com,Backup,Service,Service
`;

/** The text of an attached file, from its data URL. */
const textOf = (file: FileAttachment) => atob(file.dataUrl.slice(file.dataUrl.indexOf(',') + 1));

type Row = { username: string; email: string; firstName: string; lastName: string; type: AppAccountType };

/** Rows with an email; a missing or unknown type reads as User. */
function parseAccountsCsv(text: string): Row[] {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (lines.length < 2) return [];
  const head = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const at = (cols: string[], key: string) => cols[head.indexOf(key)]?.trim() ?? '';
  if (head.indexOf('email') < 0) return [];
  return lines.slice(1).flatMap((line) => {
    const cols = line.split(',');
    const email = at(cols, 'email');
    if (!email) return [];
    const type = APP_ACCOUNT_TYPES.find((t) => t.toLowerCase() === at(cols, 'type').toLowerCase()) ?? 'User';
    return [{ username: at(cols, 'username'), email, firstName: at(cols, 'first_name'), lastName: at(cols, 'last_name'), type }];
  });
}

function Hint({ text }: { text: string }) {
  return (
    <Tooltip title={text}>
      <span tabIndex={0} aria-label={text} className="inline-flex text-icon">
        <InfoOutlined sx={{ fontSize: 16 }} aria-hidden />
      </span>
    </Tooltip>
  );
}

/**
 * Import Accounts via CSV — the accounts twin of Import Entitlements via CSV: the illustration
 * and title, the DS drop zone taking one CSV, the application as a grey row, then what the
 * import may take away — accounts and entitlements missing from the file — as switches that are
 * off unless the admin turns them on, and the sample to copy the format from.
 */
export function ImportAccountsCsvModal({
  open,
  onClose,
  onImported,
  applicationId,
  applicationName,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (count: number) => void;
  /** Lock the import to this application. Omit on the global page to let the admin choose. */
  applicationId?: string;
  applicationName?: string;
}) {
  const [files, setFiles] = React.useState<FileAttachment[]>([]);
  const [rows, setRows] = React.useState<Row[] | null>(null);
  const [deleteMissing, setDeleteMissing] = React.useState(false);
  const [revokeMissing, setRevokeMissing] = React.useState(false);
  const [touched, setTouched] = React.useState(false);
  const [chosenAppId, setChosenAppId] = React.useState('');
  const apps = React.useMemo(() => (applicationId ? [] : listApplications()), [applicationId, open]);
  const appId = applicationId || chosenAppId;
  const appName = applicationName ?? apps.find((a) => a.id === chosenAppId)?.name ?? 'this application';

  React.useEffect(() => {
    if (!open) return;
    setFiles([]);
    setRows(null);
    setDeleteMissing(false);
    setRevokeMissing(false);
    setChosenAppId('');
    setTouched(false);
  }, [open]);

  const file = files.find((f) => f.dataUrl) ?? null;
  const error = touched && !file ? 'Choose a CSV file.' : touched && rows?.length === 0 ? 'No valid rows — check the column headers.' : undefined;

  const upload = () => {
    setTouched(true);
    if (!rows?.length || !appId) return;
    rows.forEach((r) =>
      createAppAccount({
        accountName: r.username || r.email,
        email: r.email,
        firstName: r.firstName,
        lastName: r.lastName,
        accountType: r.type,
        applicationId: appId,
        identityId: null,
      }),
    );
    onImported(rows.length);
  };

  const downloadSample = () => {
    const url = URL.createObjectURL(new Blob([SAMPLE], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = 'accounts-sample.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      closePlacement="floating"
      footerAlign="center"
      title="Import Accounts via CSV"
      width={560}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={upload}>{rows?.length ? `Upload ${rows.length} Account${rows.length === 1 ? '' : 's'}` : 'Upload'}</Button>
        </>
      }
    >
      <div className="space-y-4 pb-1">
        <div className="flex flex-col items-center px-6 pt-1 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- a static illustration */}
          <img src="/illustrations/import-csv.svg" alt="" width={56} height={56} className="mb-1.5 select-none" draggable={false} />
          <p className="text-h5 text-text-primary">Import Accounts via CSV</p>
        </div>

        <div className="flex min-h-[148px] flex-col">
          <FileAttachmentField
            label=""
            kinds={['csv']}
            maxFiles={1}
            fill
            files={files}
            onChange={(next) => {
              setFiles(next);
              const ready = next.find((f) => f.dataUrl);
              setRows(ready ? parseAccountsCsv(textOf(ready)) : null);
            }}
            error={error}
          />
        </div>

        <SettingsRow
          surface="subtle"
          title="Application"
          titleAdornment={
            <>
              <span aria-hidden className="text-danger">
                *
              </span>
              <Hint text="The application every imported account is created on." />
            </>
          }
        >
          <div className="w-56">
            {applicationId ? (
              <Select ariaLabel="Application" value={applicationId} onChange={() => undefined} disabled options={[{ value: applicationId, label: applicationName ?? '' }]} />
            ) : (
              <Select
                ariaLabel="Application"
                required
                placeholder="Select application"
                value={chosenAppId}
                onChange={setChosenAppId}
                error={touched && !chosenAppId ? 'Select an application.' : undefined}
                options={apps.map((a) => ({ value: a.id, label: a.name }))}
              />
            )}
          </div>
        </SettingsRow>

        <SettingsRow
          surface="subtle"
          title="Delete Accounts Missing From This CSV"
          titleAdornment={<Hint text={`Accounts IGA holds for ${appName} that are not in the file are deleted. Off keeps them.`} />}
        >
          <Switch checked={deleteMissing} onChange={(_, v) => setDeleteMissing(v)} aria-label="Delete accounts missing from this CSV" />
        </SettingsRow>

        <SettingsRow
          surface="subtle"
          title="Revoke Entitlements Missing From This CSV"
          titleAdornment={<Hint text="Entitlements an imported account holds that the file does not list are revoked. Off keeps them." />}
        >
          <Switch checked={revokeMissing} onChange={(_, v) => setRevokeMissing(v)} aria-label="Revoke entitlements missing from this CSV" />
        </SettingsRow>

        <SettingsRow surface="subtle" title="Sample CSV" description={`Columns: ${COLUMNS.join(', ')}.`}>
          <Button variant="secondary" size="sm" startIcon={<FileDownloadOutlined />} onClick={downloadSample}>
            Download Sample CSV
          </Button>
        </SettingsRow>
      </div>
    </Modal>
  );
}

export default ImportAccountsCsvModal;
