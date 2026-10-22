'use client';

import * as React from 'react';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import { CsvFilePicker } from './CsvFilePicker';
import { Avatar, Button, Modal, Select, StatusChip } from '@ds/components';
import {
  downloadEntitlementCsvSample,
  importEntitlementsFromCsv,
  parseEntitlementCsv,
} from '@/data/entitlements-store';
import { listEntitlementTypes } from '@/data/entitlement-types';
import { listApplications } from '@/data/directory';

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
  const [file, setFile] = React.useState<File | null>(null);
  const [rowCount, setRowCount] = React.useState<number | null>(null);
  const [applicationId, setApplicationId] = React.useState('');
  const [entitlementTypeId, setEntitlementTypeId] = React.useState('');
  const [touched, setTouched] = React.useState(false);

  const apps = React.useMemo(() => listApplications(), [open]);
  const types = React.useMemo(() => listEntitlementTypes(), [open]);

  React.useEffect(() => {
    if (!open) return;
    setFile(null);
    setRowCount(null);
    setApplicationId(lockedApplicationId ?? '');
    setEntitlementTypeId('');
    setTouched(false);
  }, [open, lockedApplicationId]);

  const appError = touched && !applicationId ? 'Select an application.' : undefined;
  const typeError = touched && !entitlementTypeId ? 'Select an entitlement type.' : undefined;
  const fileError = touched && !file ? 'Choose a CSV file.' : undefined;
  const formatError = touched && file && rowCount === 0 ? 'No valid rows — check the column headers.' : undefined;

  const clearFile = () => {
    setFile(null);
    setRowCount(null);
  };

  const pickFile = async (next: File | null) => {
    if (!next) return;
    if (!next.name.toLowerCase().endsWith('.csv')) return;
    setFile(next);
    try {
      const rows = parseEntitlementCsv(await next.text());
      setRowCount(rows.length);
    } catch {
      setRowCount(0);
    }
  };

  const upload = async () => {
    setTouched(true);
    if (!file || !applicationId || !entitlementTypeId || !rowCount) return;
    const text = await file.text();
    const rows = parseEntitlementCsv(text);
    if (rows.length === 0) return;
    const created = importEntitlementsFromCsv(rows, applicationId, entitlementTypeId);
    onImported(created.length);
  };

  const ready = Boolean(file && applicationId && entitlementTypeId && rowCount && rowCount > 0);

  return (
    <Modal
      open={open}
      onClose={onClose}
      closePlacement="floating"
      scrollBody={false}
      title="Import Entitlements via CSV"
      width={520}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={upload} disabled={!ready}>
            {ready ? `Import ${rowCount} entitlement${rowCount === 1 ? '' : 's'}` : 'Import'}
          </Button>
        </>
      }
    >
      <div className="space-y-4 pb-1">
        <div className="flex flex-col items-center px-6 pt-1 text-center">
          <div className="relative mb-2">
            <Avatar
              name="CSV import"
              size="md"
              kind="entity"
              icon={<DescriptionOutlined sx={{ fontSize: 20 }} aria-hidden />}
            />
            <span
              className="absolute -bottom-0.5 -right-0.5 grid h-6 w-6 place-items-center rounded-full border-2 border-surface bg-brand text-icon-inverse"
              aria-hidden
            >
              <UploadFileOutlined sx={{ fontSize: 12 }} />
            </span>
          </div>
          <p className="text-h5 text-text-primary">Import Entitlements via CSV</p>
          <p className="mt-0.5 text-caption text-text-secondary">
            Bulk-create entitlements for one application.
          </p>
        </div>

        <CsvFilePicker
          file={file}
          onFile={(f) => void pickFile(f)}
          onClear={clearFile}
          columns={['name', 'value', 'description', 'risk']}
          onDownloadTemplate={downloadEntitlementCsvSample}
          templateLabel="Download Sample"
          meta={
            rowCount != null && rowCount > 0 ? (
              <StatusChip intent="success" dot={false} label={`${rowCount} ready`} />
            ) : (
              <span className="text-danger">No Valid Rows</span>
            )
          }
          error={formatError ?? fileError}
        />

        <div className={lockedApplicationId ? '' : 'grid gap-3 sm:grid-cols-2'}>
          {lockedApplicationId ? null : (
            <Select
              label="Application"
              required
              size="xs"
              placeholder="Select application"
              value={applicationId}
              onChange={setApplicationId}
              error={appError}
              options={apps.map((a) => ({ value: a.id, label: a.name }))}
            />
          )}
          <Select
            label="Entitlement Type"
            required
            size="xs"
            placeholder="Select entitlement type"
            value={entitlementTypeId}
            onChange={setEntitlementTypeId}
            error={typeError}
            options={types.map((t) => ({ value: t.id, label: t.name }))}
          />
        </div>
      </div>
    </Modal>
  );
}
