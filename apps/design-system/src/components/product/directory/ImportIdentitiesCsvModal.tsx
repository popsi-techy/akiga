'use client';

import * as React from 'react';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import BusinessOutlined from '@mui/icons-material/BusinessOutlined';
import LaptopOutlined from '@mui/icons-material/LaptopOutlined';
import PostAddOutlined from '@mui/icons-material/PostAddOutlined';
import KeyOutlined from '@mui/icons-material/KeyOutlined';
import { Button, FileAttachmentField, Modal, Switch, type FileAttachment } from '@ds/components';
import { IMPORT_SOURCES, IMPORT_SPECS, createImportJob, readCsv, type ImportJob, type ImportSource, type ImportType } from '@/data/import-jobs';

export type { ImportType } from '@/data/import-jobs';

const ICONS: Record<ImportType, React.ReactNode> = {
  identities: <PersonAddAltOutlined />,
  accounts: <LinkOutlined />,
  'business-roles': <BusinessOutlined />,
  'technical-roles': <LaptopOutlined />,
  'technical-role-definitions': <PostAddOutlined />,
  'technical-role-entitlements': <KeyOutlined />,
};

/** The CSV imports one page offers, in Add-menu order. `label` names the import in the menu and the modal title. */
export const importTypesFor = (source: ImportSource) =>
  IMPORT_SOURCES[source].types.map((value) => ({ value, label: IMPORT_SPECS[value].label, icon: ICONS[value] }));

/** The Internal Identities imports. */
export const IMPORT_TYPES = importTypesFor('identities');

const textOf = (file: FileAttachment) => atob(file.dataUrl.slice(file.dataUrl.indexOf(',') + 1));

/**
 * Import via CSV: the upload only. Which import is chosen in the Add menu, so the modal opens
 * on that import's template and file field.
 *
 * Nothing is applied from here. A file can run to thousands of rows, so it is checked in the
 * background and reviewed on its own screen — the column mapping and every row, at full width —
 * where an administrator approves it. `onQueued` hands over the new job.
 */
export function ImportIdentitiesCsvModal({
  open,
  type,
  source,
  onClose,
  onQueued,
}: {
  open: boolean;
  /** The import, picked from the Add menu. */
  type: ImportType;
  /** The page the upload starts from: where its banner shows and its breadcrumb leads back. */
  source: ImportSource;
  onClose: () => void;
  onQueued: (job: ImportJob) => void;
}) {
  const [files, setFiles] = React.useState<FileAttachment[]>([]);
  const [sendEmail, setSendEmail] = React.useState(false);
  React.useEffect(() => {
    if (!open) return;
    setFiles([]);
    setSendEmail(false);
  }, [open, type]);

  const spec = IMPORT_SPECS[type];
  const file = files.find((f) => f.dataUrl);
  const csv = file ? textOf(file) : '';
  const { headers, rows } = csv ? readCsv(csv) : { headers: [], rows: [] };
  const fileError = file
    ? headers.length === 0
      ? 'The file has no header row.'
      : rows.length === 0
        ? 'The file has no rows under its header.'
        : undefined
    : undefined;

  const downloadSample = () => {
    const header = spec.fields.map((f) => f.key).join(',');
    const url = URL.createObjectURL(new Blob([`${header}\n${spec.sample.join('\n')}\n`], { type: 'text/csv' }));
    const a = document.createElement('a');
    a.href = url;
    a.download = `${spec.type}-template.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const upload = () => {
    if (!file || fileError) return;
    onQueued(createImportJob({ type, source, fileName: file.name, csv, sendInvite: type === 'identities' && sendEmail }));
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`Import ${spec.label}`}
      width={640}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={upload} disabled={!file || Boolean(fileError)}>
            Upload {rows.length ? `${rows.length} Row${rows.length === 1 ? '' : 's'}` : 'File'}
          </Button>
        </>
      }
    >
      <div className="space-y-4">
        {/* What the file must contain comes first: the template, then the upload. */}
        <div className="flex items-start justify-between gap-4 rounded-md bg-subtle px-4 py-3">
          <span className="min-w-0">
            <span className="block text-body-sm-medium text-text-primary">Required Columns</span>
            <span className="block text-caption text-text-secondary">
              {spec.fields.filter((f) => f.required).map((f) => f.key).join(', ')}
            </span>
          </span>
          <span className="shrink-0">
            <Button variant="secondary" size="sm" startIcon={<FileDownloadOutlined />} onClick={downloadSample}>
              Download Template
            </Button>
          </span>
        </div>
        <div className="flex min-h-[148px] flex-col">
          <FileAttachmentField label="" kinds={['csv']} maxFiles={1} fill files={files} onChange={setFiles} error={fileError} />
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
        <p className="text-caption text-text-secondary">
          Nothing is imported yet. The file is checked in the background; you map its columns and approve the rows on the review screen.
        </p>
      </div>
    </Modal>
  );
}

export default ImportIdentitiesCsvModal;
