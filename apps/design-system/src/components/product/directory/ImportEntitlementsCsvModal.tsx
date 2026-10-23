'use client';

import * as React from 'react';
import FileDownloadOutlined from '@mui/icons-material/FileDownloadOutlined';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Button, FileAttachmentField, Modal, Select, SettingsRow, Tooltip, type FileAttachment } from '@ds/components';
import {
  downloadEntitlementCsvSample,
  importEntitlementsFromCsv,
  parseEntitlementCsv,
} from '@/data/entitlements-store';
import { listEntitlementTypes } from '@/data/entitlement-types';
import { listApplications } from '@/data/directory';

/** The text of an attached file, from its data URL. */
const textOf = (file: FileAttachment) => atob(file.dataUrl.slice(file.dataUrl.indexOf(',') + 1));

/**
 * Import Entitlements via CSV — bulk-create entitlements for one application.
 *
 * Read top to bottom as the job goes: what this is (the import illustration and title), the file
 * (the DS attachment drop zone, the same one an access request uses, taking one CSV), where the
 * rows land (application and entitlement type), and — for a first import — the sample to copy
 * the format from. Opened from an application, its application is fixed.
 */
export function ImportEntitlementsCsvModal({
  open,
  onClose,
  onImported,
  lockedApplicationId,
}: {
  open: boolean;
  onClose: () => void;
  onImported: (count: number) => void;
  /** When set, every imported row is created on this application. */
  lockedApplicationId?: string;
}) {
  const [files, setFiles] = React.useState<FileAttachment[]>([]);
  const [rowCount, setRowCount] = React.useState<number | null>(null);
  const [applicationId, setApplicationId] = React.useState('');
  const [entitlementTypeId, setEntitlementTypeId] = React.useState('');
  const [touched, setTouched] = React.useState(false);

  const apps = React.useMemo(() => listApplications(), [open]);
  const types = React.useMemo(() => listEntitlementTypes(), [open]);

  React.useEffect(() => {
    if (!open) return;
    setFiles([]);
    setRowCount(null);
    setApplicationId(lockedApplicationId ?? '');
    setEntitlementTypeId('');
    setTouched(false);
  }, [open, lockedApplicationId]);

  const file = files.find((f) => f.dataUrl) ?? null;
  const appId = lockedApplicationId || applicationId;
  const appError = touched && !appId ? 'Select an application.' : undefined;
  const typeError = touched && !entitlementTypeId ? 'Select an entitlement type.' : undefined;
  const fileError = touched && !file ? 'Choose a CSV file.' : undefined;
  const formatError = touched && file && rowCount === 0 ? 'No valid rows — check the column headers.' : undefined;

  const upload = () => {
    setTouched(true);
    if (!file || !appId || !entitlementTypeId || !rowCount) return;
    const rows = parseEntitlementCsv(textOf(file));
    if (rows.length === 0) return;
    const created = importEntitlementsFromCsv(rows, appId, entitlementTypeId);
    onImported(created.length);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      closePlacement="floating"
      // The body scrolls between a fixed footer if the window is short; the buttons stay put,
      // centred under the centred hero.
      footerAlign="center"
      title="Import Entitlements via CSV"
      width={560}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={upload}>{rowCount ? `Upload ${rowCount} Entitlement${rowCount === 1 ? '' : 's'}` : 'Upload'}</Button>
        </>
      }
    >
      <div className="space-y-4 pb-1">
        <div className="flex flex-col items-center px-6 pt-1 text-center">
          {/* eslint-disable-next-line @next/next/no-img-element -- a static illustration */}
          <img src="/illustrations/import-csv.svg" alt="" width={56} height={56} className="mb-1.5 select-none" draggable={false} />
          <p className="text-h5 text-text-primary">Import Entitlements via CSV</p>
        </div>

        <div className="flex min-h-[148px] flex-col">
          <FileAttachmentField
            // No label: the title above already says this is the CSV.
            label=""
            kinds={['csv']}
            maxFiles={1}
            fill
            files={files}
            onChange={(next) => {
              setFiles(next);
              const ready = next.find((f) => f.dataUrl);
              setRowCount(ready ? parseEntitlementCsv(textOf(ready)).length : null);
            }}
            error={formatError ?? fileError}
          />
        </div>

        {/* Where the rows land, as grey setting rows like Sample CSV: the label on the left, the
            choice on the right. */}
        <SettingsRow
          surface="subtle"
          title="Application"
          titleAdornment={
            <>
              <span aria-hidden className="text-danger">*</span>
              <Tooltip title="The application every imported entitlement is created on."><span tabIndex={0} aria-label="The application every imported entitlement is created on." className="inline-flex text-icon"><InfoOutlined sx={{ fontSize: 16 }} aria-hidden /></span></Tooltip>
            </>
          }
        >
          <div className="w-56">
            <Select
              ariaLabel="Application"
              required
              placeholder="Select application"
              value={appId}
              onChange={setApplicationId}
              disabled={Boolean(lockedApplicationId)}
              error={appError}
              searchable
              searchPlaceholder="Search applications"
              options={apps.map((a) => ({ value: a.id, label: a.name }))}
            />
          </div>
        </SettingsRow>

        <SettingsRow
          surface="subtle"
          title="Entitlement Type"
          titleAdornment={
            <>
              <span aria-hidden className="text-danger">*</span>
              <Tooltip title="The type every imported entitlement gets."><span tabIndex={0} aria-label="The type every imported entitlement gets." className="inline-flex text-icon"><InfoOutlined sx={{ fontSize: 16 }} aria-hidden /></span></Tooltip>
            </>
          }
        >
          <div className="w-56">
            <Select
              ariaLabel="Entitlement Type"
              required
              placeholder="Select entitlement type"
              value={entitlementTypeId}
              onChange={setEntitlementTypeId}
              error={typeError}
              options={types.map((t) => ({ value: t.id, label: t.name }))}
            />
          </div>
        </SettingsRow>

        <SettingsRow
          surface="subtle"
          title="Sample CSV"
          description="Columns: name, value, description, risk, requestable."
        >
          <Button variant="secondary" size="sm" startIcon={<FileDownloadOutlined />} onClick={downloadEntitlementCsvSample}>
            Download Sample CSV
          </Button>
        </SettingsRow>
      </div>
    </Modal>
  );
}

export default ImportEntitlementsCsvModal;
