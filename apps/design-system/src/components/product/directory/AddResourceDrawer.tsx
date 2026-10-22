'use client';

import * as React from 'react';
import PostAddOutlined from '@mui/icons-material/PostAddOutlined';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import { Button, Drawer, FileAttachmentField, InfoBanner, Input, RadioCardGroup, Select, SettingsRow, useToast, type FileAttachment } from '@ds/components';
import type { ObjectTypeDef } from '@/data/reconciliation';

type Method = 'form' | 'csv';

/** The fields a resource is added with — accounts and entitlements have their own, the rest a name. */
type Field = {
  key: string;
  label: string;
  placeholder?: string;
  required?: boolean;
  options?: { value: string; label: string }[];
};

const FIELDS: Partial<Record<ObjectTypeDef['id'], Field[]>> = {
  accounts: [
    { key: 'username', label: 'Username', placeholder: 'Enter username e.g. sofia.rossi', required: true },
    { key: 'email', label: 'Email', placeholder: 'Enter email e.g. sofia.rossi@acme.com', required: true },
    { key: 'displayName', label: 'Display Name', placeholder: 'Enter display name e.g. Sofia Rossi' },
    {
      key: 'status',
      label: 'Account Status',
      options: [
        { value: 'active', label: 'Active' },
        { value: 'disabled', label: 'Disabled' },
      ],
    },
  ],
  entitlements: [
    { key: 'name', label: 'Entitlement Name', placeholder: 'Enter name e.g. Finance Read', required: true },
    { key: 'value', label: 'Entitlement Value', placeholder: 'Enter value e.g. fin_read', required: true },
    { key: 'description', label: 'Description', placeholder: 'Enter description e.g. Read access to finance reports' },
  ],
};
const fieldsFor = (type: ObjectTypeDef): Field[] =>
  FIELDS[type.id] ?? [
    { key: 'name', label: `${type.noun.charAt(0).toUpperCase()}${type.noun.slice(1)} Name`, placeholder: 'Enter name', required: true },
    { key: 'description', label: 'Description', placeholder: 'Enter description' },
  ];

/** The columns a CSV for this resource carries — the form's fields, as headers. */
const csvColumns = (type: ObjectTypeDef) => fieldsFor(type).map((f) => f.key);

/**
 * Add an application resource by hand — an account or entitlement the connector has not
 * brought in, or, without a connector, the record IGA keeps of what exists in the app.
 *
 * Two ways in, chosen first: one record through a form, or many through a CSV (with a
 * template of the columns). What saving does depends on provisioning:
 *
 * - **On** — IGA creates the resource in the application through its connector, then records it.
 * - **Off** — IGA only records it; the resource must already exist in the application.
 *
 * The drawer says which, up front, so nobody expects an account to appear in the app when it
 * will not — or creates one twice.
 */
export function AddResourceDrawer({
  open,
  onClose,
  type,
  applicationName,
  provisioning,
  onUploadCsv,
}: {
  open: boolean;
  onClose: () => void;
  type: ObjectTypeDef | null;
  applicationName: string;
  /** Whether IGA provisions to this application (has a connector that can create the resource). */
  provisioning: boolean;
  /** Runs the CSV through the tab's upload flow, so it shows its progress and joins the history. */
  onUploadCsv: (type: ObjectTypeDef) => void;
}) {
  const toast = useToast();
  const [method, setMethod] = React.useState<Method>('form');
  const [values, setValues] = React.useState<Record<string, string>>({});
  const [files, setFiles] = React.useState<FileAttachment[]>([]);
  const [rows, setRows] = React.useState<number | null>(null);
  const [touched, setTouched] = React.useState(false);

  // Fresh each time it opens, so a cancelled entry never comes back.
  React.useEffect(() => {
    if (!open) return;
    setMethod('form');
    setValues({ status: 'active' });
    setFiles([]);
    setRows(null);
    setTouched(false);
  }, [open, type?.id]);

  if (!type) return null;
  const noun = type.noun;
  const Noun = `${noun.charAt(0).toUpperCase()}${noun.slice(1)}`;
  const fields = fieldsFor(type);
  const missing = fields.filter((f) => f.required && !(values[f.key] ?? '').trim());

  const save = () => {
    setTouched(true);
    if (method === 'form') {
      if (missing.length) {
        toast.error('Some required fields are still empty.');
        return;
      }
      toast.success(
        provisioning
          ? `${Noun} created in ${applicationName} and added to IGA.`
          : `${Noun} added to IGA.`,
      );
      onClose();
      return;
    }
    if (!files.length || !rows) {
      toast.error(files.length ? 'The file has no rows to add.' : 'Choose a CSV file to upload.');
      return;
    }
    onClose();
    onUploadCsv(type);
  };

  const downloadTemplate = () => {
    const csv = `${csvColumns(type).join(',')}\n`;
    const url = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${type.id}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<PostAddOutlined sx={{ fontSize: 22 }} />}
      title={`Add ${type.label} Manually`}
      subtitle={
        provisioning
          ? `Creates the ${noun} in ${applicationName}, then records it in IGA.`
          : `Records ${noun}s that already exist in ${applicationName}.`
      }
      width={560}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>
            {method === 'form' ? `Add ${Noun}` : rows ? `Upload ${rows} ${rows === 1 ? Noun : type.label}` : `Upload ${type.label}`}
          </Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        {/* What saving does, before anything is filled in. */}
        <InfoBanner
          tone="info"
          title={provisioning ? 'Provisioning On' : 'Provisioning Off'}
          description={
            provisioning
              ? `IGA creates each ${noun} in ${applicationName} through its connector. If ${applicationName} rejects one, it is not added.`
              : `IGA does not create anything in ${applicationName}. Add only ${noun}s that already exist there.`
          }
        />

        <RadioCardGroup
          ariaLabel="How to add"
          columns={2}
          appearance="outlined"
          value={method}
          onChange={(v) => {
            setMethod(v as Method);
            setTouched(false);
          }}
          options={[
            { value: 'form', label: 'Fill a Form', description: `Add one ${noun} at a time.` },
            { value: 'csv', label: 'Upload a CSV', description: `Add many ${noun}s from one file.` },
          ]}
        />

        {method === 'form' ? (
          <div className="flex flex-col gap-4">
            {fields.map((f) =>
              f.options ? (
                <Select
                  key={f.key}
                  label={f.label}
                  options={f.options}
                  value={values[f.key] ?? ''}
                  onChange={(v) => setValues((p) => ({ ...p, [f.key]: v }))}
                  placeholder={`Select ${f.label.toLowerCase()}`}
                />
              ) : (
                <Input
                  key={f.key}
                  label={f.label}
                  placeholder={f.placeholder}
                  required={f.required}
                  value={values[f.key] ?? ''}
                  onChange={(e) => setValues((p) => ({ ...p, [f.key]: e.target.value }))}
                  error={touched && f.required && !(values[f.key] ?? '').trim() ? `Enter ${f.label.toLowerCase()}.` : undefined}
                />
              ),
            )}
          </div>
        ) : (
          // The DS attachment field, as on an access request — taking one CSV here.
          <div className="flex min-h-[240px] flex-1 flex-col gap-4">
            <FileAttachmentField
              label="CSV File"
              kinds={['csv']}
              maxFiles={1}
              fill
              files={files}
              onChange={(next) => {
                setFiles(next);
                // Rows under the header line — what the upload will add.
                const ready = next.find((f) => f.dataUrl);
                if (!ready) return setRows(null);
                const text = atob(ready.dataUrl.slice(ready.dataUrl.indexOf(',') + 1));
                setRows(Math.max(text.split(/\r?\n/).filter((l) => l.trim()).length - 1, 0));
              }}
              error={touched && !files.length ? 'Choose a CSV file to upload.' : touched && rows === 0 ? 'The file has no rows under its header.' : undefined}
            />
            {/* The template, as a settings well: what the file needs, and the download beside it. */}
            <SettingsRow
              surface="subtle"
              title="CSV Template"
              description={`Columns: ${csvColumns(type).join(', ')}.`}
            >
              <Button variant="secondary" size="sm" startIcon={<FileDownloadOutlined />} onClick={downloadTemplate}>
                Download Template
              </Button>
            </SettingsRow>
          </div>
        )}
      </div>
    </Drawer>
  );
}

export default AddResourceDrawer;
