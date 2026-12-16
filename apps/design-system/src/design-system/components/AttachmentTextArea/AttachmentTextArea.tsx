'use client';

import * as React from 'react';
import { FieldError } from '../Input/FieldError';
import IconButton from '@mui/material/IconButton';
import AttachFileOutlined from '@mui/icons-material/AttachFileOutlined';
import { Tooltip } from '../Tooltip/Tooltip';
import { FileAttachmentPreview, FileRow, animateProgress } from '../FileAttachmentField/FileAttachmentField';
import {
  FILE_ATTACHMENT_DEFAULT_KINDS,
  FILE_ATTACHMENT_MAX_BYTES,
  downloadFileAttachment,
  fileAttachmentAccept,
  fileAttachmentCanPreview,
  fileAttachmentIsReady,
  fileAttachmentKind,
  fileAttachmentKindsPhrase,
  formatFileSize,
  readFileAsAttachment,
  type FileAttachment,
  type FileAttachmentKind,
  type FileAttachmentReject,
} from '../FileAttachmentField/fileAttachment';

/**
 * AttachmentTextArea — a reason and its evidence in one field.
 *
 * A fixed-height text box with the files that back it up inside the same outline: a strip of
 * file cards under the text that scrolls sideways, and a paperclip at the bottom right to add
 * more. Files dropped onto the field are taken too; a drag of selected text is left alone.
 *
 * The cards are FileAttachmentField's, so a file reads the same here as on the reviewer's
 * side: a progress bar while it is read, "Uploaded" or "Failed" with Try Again after, a click
 * to preview, and a kebab for preview and download.
 *
 * Use where a form asks why and for proof together (an access request's justification). Where
 * files are the point of the field — an import, a document set — use FileAttachmentField.
 */
export interface AttachmentTextAreaProps {
  label?: string;
  /** Accessible name when there is no visible label. */
  ariaLabel?: string;
  required?: boolean;
  placeholder?: string;
  value: string;
  onChange: (value: string) => void;
  /** Visible lines of text; the box never grows. @default 4 */
  rows?: number;
  /** The most characters taken; a "n / max" count sits at the right of the helper line. */
  maxLength?: number;
  helperText?: React.ReactNode;
  error?: string;
  disabled?: boolean;
  readOnly?: boolean;
  files: FileAttachment[];
  /** The list after an add or a remove. Return `false` when it could not be saved. */
  onFilesChange?: (files: FileAttachment[]) => boolean | void;
  /** @default PDF, Word, image */
  kinds?: FileAttachmentKind[];
  maxFiles?: number;
  maxBytes?: number;
  onReject?: (errors: FileAttachmentReject[]) => void;
  /** The paperclip's accessible name and tooltip. @default 'Attach Files' */
  attachLabel?: string;
}

const carriesFiles = (e: React.DragEvent) => Array.from(e.dataTransfer.types).includes('Files');

export function AttachmentTextArea({
  label,
  ariaLabel,
  required = false,
  placeholder,
  value,
  onChange,
  rows = 4,
  maxLength,
  helperText,
  error,
  disabled = false,
  readOnly = false,
  files,
  onFilesChange,
  kinds = FILE_ATTACHMENT_DEFAULT_KINDS,
  maxFiles,
  maxBytes = FILE_ATTACHMENT_MAX_BYTES,
  onReject,
  attachLabel = 'Attach Files',
}: AttachmentTextAreaProps) {
  const id = React.useId();
  const helperId = `${id}-helper`;
  const pickerRef = React.useRef<HTMLInputElement>(null);
  const textRef = React.useRef<HTMLTextAreaElement>(null);
  const dragDepth = React.useRef(0);
  const [dropping, setDropping] = React.useState(false);
  const [preview, setPreview] = React.useState<FileAttachment | null>(null);
  // Files being read or that failed: shown as cards beside `files` until they join it or are removed.
  const [drafts, setDrafts] = React.useState<FileAttachment[]>([]);
  const retryFiles = React.useRef(new Map<string, File>());
  const filesRef = React.useRef(files);
  filesRef.current = files;
  // Added but not yet back through `files`, so two files finishing together both land.
  const unpublished = React.useRef<FileAttachment[]>([]);
  React.useEffect(() => {
    unpublished.current = unpublished.current.filter((u) => !files.some((f) => f.id === u.id));
    setDrafts((d) => d.filter((x) => !files.some((f) => f.id === x.id)));
  }, [files]);

  // Newest first: the file just added is the one the reader is looking for.
  const shown = (readOnly ? files.filter(fileAttachmentIsReady) : [...files, ...drafts]).reverse();
  const stripRef = React.useRef<HTMLUListElement>(null);
  const drafted = drafts.length;
  React.useEffect(() => {
    if (drafted > 0) stripRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
  }, [drafted]);
  const locked = disabled || readOnly;
  const atLimit = maxFiles != null && shown.length >= maxFiles;
  const canAdd = !locked && !atLimit && Boolean(onFilesChange);
  const accept = fileAttachmentAccept(kinds);

  const patch = (fileId: string, next: Partial<FileAttachment>) =>
    setDrafts((d) => d.map((x) => (x.id === fileId ? { ...x, ...next } : x)));
  const setProgress = (fileId: string, pct: number) => patch(fileId, { progress: Math.round(Math.min(100, Math.max(0, pct))) });

  const addOne = async (file: File, reuseId?: string) => {
    const detected = fileAttachmentKind(file);
    const kind = detected && kinds.includes(detected) ? detected : null;
    const fileId = reuseId ?? `att-${crypto.randomUUID()}`;
    const base: FileAttachment = {
      id: fileId,
      name: file.name,
      size: file.size,
      mimeType: file.type || 'application/octet-stream',
      kind: kind ?? 'pdf',
      dataUrl: '',
      addedAt: new Date().toISOString(),
      status: 'uploading',
      progress: 8,
    };
    retryFiles.current.set(fileId, file);

    if (!kind || file.size > maxBytes) {
      const reject: FileAttachmentReject = !kind
        ? { name: file.name, reason: 'type', message: `${file.name} is not a ${fileAttachmentKindsPhrase(kinds)} file.` }
        : { name: file.name, reason: 'size', message: `${file.name} is larger than ${formatFileSize(maxBytes)}.` };
      setDrafts((d) => [...d.filter((x) => x.id !== fileId), { ...base, status: 'failed', error: reject.message, progress: 0 }]);
      onReject?.([reject]);
      return;
    }

    setDrafts((d) => [...d.filter((x) => x.id !== fileId), base]);
    const result = await readFileAsAttachment(file, maxBytes, (pct) => setProgress(fileId, Math.max(8, pct)));
    if ('reason' in result) {
      patch(fileId, { status: 'failed', error: result.message, progress: 0 });
      onReject?.([result]);
      return;
    }
    await animateProgress(fileId, 80, 100, setProgress);

    const ready: FileAttachment = { ...result, id: fileId, kind, status: 'success' };
    delete ready.progress;
    unpublished.current = [...unpublished.current, ready];
    if (onFilesChange?.([...filesRef.current, ...unpublished.current]) === false) {
      unpublished.current = unpublished.current.filter((f) => f.id !== fileId);
      patch(fileId, { status: 'failed', error: 'Could not save this file. Try a smaller file.', progress: 0 });
      return;
    }
    retryFiles.current.delete(fileId);
  };

  const add = (list: File[]) => {
    if (!canAdd || list.length === 0) return;
    const room = maxFiles != null ? maxFiles - shown.length : list.length;
    if (list.length > room) {
      onReject?.([
        { name: list[room]?.name ?? 'file', reason: 'limit', message: maxFiles === 1 ? 'You can attach one file.' : `You can attach up to ${maxFiles} files.` },
      ]);
    }
    list.slice(0, room).forEach((f) => void addOne(f));
  };

  const remove = (fileId: string) => {
    if (locked) return;
    retryFiles.current.delete(fileId);
    setDrafts((d) => d.filter((x) => x.id !== fileId));
    unpublished.current = unpublished.current.filter((f) => f.id !== fileId);
    if (files.some((f) => f.id === fileId)) onFilesChange?.(files.filter((f) => f.id !== fileId));
    textRef.current?.focus();
  };

  const retry = (fileId: string) => {
    const file = retryFiles.current.get(fileId);
    if (file && !locked) void addOne(file, fileId);
  };

  const open = (file: FileAttachment) => {
    if (!fileAttachmentIsReady(file)) return;
    if (fileAttachmentCanPreview(file.kind)) setPreview(file);
    else downloadFileAttachment(file);
  };

  const dropHandlers = {
    onDragEnter: (e: React.DragEvent) => {
      if (!canAdd || !carriesFiles(e)) return;
      e.preventDefault();
      dragDepth.current += 1;
      setDropping(true);
    },
    onDragOver: (e: React.DragEvent) => {
      if (!canAdd || !carriesFiles(e)) return;
      e.preventDefault();
      e.dataTransfer.dropEffect = 'copy';
    },
    onDragLeave: () => {
      dragDepth.current = Math.max(0, dragDepth.current - 1);
      if (dragDepth.current === 0) setDropping(false);
    },
    onDrop: (e: React.DragEvent) => {
      dragDepth.current = 0;
      setDropping(false);
      if (!canAdd || !carriesFiles(e)) return;
      e.preventDefault();
      add(Array.from(e.dataTransfer.files));
    },
  };

  const outline = dropping
    ? 'border-dashed border-brand ring-1 ring-brand'
    : error
      ? 'border-danger focus-within:ring-1 focus-within:ring-danger'
      : 'border-border-control hover:border-border-strong focus-within:border-border-focus focus-within:ring-1 focus-within:ring-border-focus focus-within:hover:border-border-focus';

  const helper = error ? <FieldError>{error}</FieldError> : helperText;

  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="mb-1.5 block text-body-sm-strong text-text-primary">
          {label}
          {required && (
            <span aria-hidden className="text-danger">
              {' '}
              *
            </span>
          )}
        </label>
      )}
      <div
        {...dropHandlers}
        className={[
          'rounded-md border transition-colors',
          readOnly ? 'bg-subtle' : 'bg-surface',
          disabled ? 'opacity-60' : '',
          outline,
        ].join(' ')}
      >
        <textarea
          ref={textRef}
          id={id}
          rows={rows}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          maxLength={maxLength}
          disabled={disabled}
          readOnly={readOnly}
          required={required}
          aria-label={label ? undefined : ariaLabel}
          aria-invalid={error ? true : undefined}
          aria-describedby={helper || maxLength != null ? helperId : undefined}
          className="ds-textarea block w-full resize-none bg-transparent font-sans px-3 pt-2.5 text-body text-text-primary placeholder:text-text-tertiary focus:outline-none disabled:cursor-not-allowed"
        />
        {shown.length > 0 && (
          // One row that scrolls sideways: the text box keeps its height however many files there are.
          <ul ref={stripRef} aria-label="Attached files" className="ds-scroll flex items-start gap-2 overflow-x-auto px-2 pb-1 pt-1">
            {shown.map((f) => (
              <li key={f.id} className="w-56 shrink-0 rounded-md border border-border bg-surface">
                <FileRow
                  file={f}
                  readOnly={locked}
                  canRetry={!locked && retryFiles.current.has(f.id)}
                  onOpen={() => open(f)}
                  onRemove={() => remove(f.id)}
                  onRetry={() => retry(f.id)}
                />
              </li>
            ))}
          </ul>
        )}
        {!readOnly && (
          <div className="flex items-center justify-end px-1.5 pb-1.5">
            <Tooltip title={atLimit ? `You can attach up to ${maxFiles} files.` : attachLabel}>
              <span className="shrink-0">
                <IconButton
                  size="small"
                  aria-label={attachLabel}
                  disabled={!canAdd}
                  onClick={() => pickerRef.current?.click()}
                  sx={{ color: 'var(--ds-color-icon-default)' }}
                >
                  <AttachFileOutlined sx={{ fontSize: 18 }} />
                </IconButton>
              </span>
            </Tooltip>
            <input
              ref={pickerRef}
              type="file"
              multiple={maxFiles !== 1}
              hidden
              accept={accept}
              onChange={(e) => {
                const list = Array.from(e.target.files ?? []);
                e.target.value = '';
                add(list);
              }}
            />
          </div>
        )}
      </div>
      {(helper || maxLength != null) && (
        <p id={helperId} className={`mt-1.5 flex items-start justify-between gap-3 text-caption ${error ? 'text-danger' : 'text-text-secondary'}`}>
          <span>{helper}</span>
          {maxLength != null && (
            <span className="shrink-0 tabular-nums text-text-tertiary">
              {value.length.toLocaleString('en-US')} / {maxLength.toLocaleString('en-US')}
            </span>
          )}
        </p>
      )}
      <FileAttachmentPreview file={preview} onClose={() => setPreview(null)} />
    </div>
  );
}

export default AttachmentTextArea;
