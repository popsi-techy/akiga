'use client';

import * as React from 'react';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import { Avatar } from '@ds/components';

/**
 * One CSV file for an import: a dashed drop zone ("Drop CSV here or browse") that names the
 * columns and offers the template, and once a file is chosen, a card with its name, what was
 * read from it (`meta`), Replace and remove. Shared by every CSV import in the directory, so
 * they all take a file the same way.
 *
 * The DS FileAttachmentField is for supporting documents (PDF, Word, image) and rejects a CSV;
 * an import takes exactly one data file, which is what this is for.
 */
export function CsvFilePicker({
  file,
  onFile,
  onClear,
  columns,
  onDownloadTemplate,
  templateLabel = 'Download Template',
  meta,
  error,
}: {
  file: File | null;
  onFile: (file: File) => void;
  onClear: () => void;
  /** The columns the file is read by, named in the drop zone. */
  columns: string[];
  onDownloadTemplate?: () => void;
  templateLabel?: string;
  /** What was read from the chosen file — "12 ready", "No valid rows". */
  meta?: React.ReactNode;
  error?: string;
}) {
  const [dragOver, setDragOver] = React.useState(false);
  const inputRef = React.useRef<HTMLInputElement>(null);
  const pick = (next: File | null | undefined) => {
    if (!next || !next.name.toLowerCase().endsWith('.csv')) return;
    onFile(next);
  };
  const clear = () => {
    if (inputRef.current) inputRef.current.value = '';
    onClear();
  };

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".csv,text/csv"
        className="sr-only"
        onChange={(e) => pick(e.target.files?.item(0))}
      />
      {file ? (
        <div className="flex items-center gap-3 rounded-lg border border-border bg-subtle px-3 py-2.5">
          <Avatar name={file.name} size="sm" kind="entity" icon={<DescriptionOutlined sx={{ fontSize: 16 }} />} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-body-sm-strong text-text-primary">{file.name}</p>
            <p className="mt-0.5 flex flex-wrap items-center gap-2 text-caption text-text-secondary">
              {meta}
              <button type="button" onClick={() => inputRef.current?.click()} className="text-body-sm-medium text-text-link hover:underline">
                Replace
              </button>
            </p>
          </div>
          <button
            type="button"
            onClick={clear}
            aria-label={`Remove ${file.name}`}
            className="grid h-8 w-8 shrink-0 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <CloseOutlined sx={{ fontSize: 18 }} aria-hidden />
          </button>
        </div>
      ) : (
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragOver(true);
          }}
          onDragLeave={() => setDragOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragOver(false);
            pick(e.dataTransfer.files.item(0));
          }}
          className={`rounded-lg border border-dashed px-3 py-3 transition-colors ${
            dragOver ? 'border-brand bg-brand-subtle' : 'border-border-strong bg-surface'
          }`}
        >
          <div className="flex items-center gap-3">
            <Avatar name="Add CSV file" size="sm" kind="entity" icon={<UploadFileOutlined sx={{ fontSize: 16 }} aria-hidden />} />
            <div className="min-w-0 flex-1">
              <p className="text-body-sm-medium text-text-primary">
                Drop CSV here or{' '}
                <button type="button" onClick={() => inputRef.current?.click()} className="text-text-link hover:underline">
                  browse
                </button>
              </p>
              <p className="mt-0.5 text-caption text-text-tertiary">
                Columns: {columns.join(', ')}
                {onDownloadTemplate ? (
                  <>
                    {' · '}
                    <button type="button" onClick={onDownloadTemplate} className="text-text-link hover:underline">
                      {templateLabel}
                    </button>
                  </>
                ) : null}
              </p>
            </div>
          </div>
        </div>
      )}
      {error ? <p className="mt-1.5 text-caption text-danger">{error}</p> : null}
    </div>
  );
}

export default CsvFilePicker;
