'use client';

import * as React from 'react';
import Popover from '@mui/material/Popover';
import EditNoteOutlined from '@mui/icons-material/EditNoteOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import { Button } from '../Button/Button';
import { TextArea } from '../TextArea/TextArea';

/**
 * NoteCell — a short written note inside a table cell, such as the justification for a row's
 * decision.
 *
 * Why it exists: a text field in every row makes a table a form (tall rows, a wall of boxes,
 * columns squeezed to fit). The cell instead stays one line: empty, it is a link-blue
 * "Add Justification"; filled, it is the note itself, clamped to two lines, with an edit pencil
 * on hover. The note is written in a popover anchored to the cell, so the table never reflows.
 *
 * `error` marks a required note that is missing: the empty link turns danger red.
 */
export interface NoteCellProps {
  value: string;
  onChange: (next: string) => void;
  /** The note's name, e.g. "Justification". Labels the field and the empty link. */
  label: string;
  /** Names the row for assistive tech, e.g. `Justification for Email`. */
  ariaLabel: string;
  placeholder?: string;
  maxLength?: number;
  /** A required note is missing (after a submit attempt). */
  error?: boolean;
}

export function NoteCell({ value, onChange, label, ariaLabel, placeholder, maxLength, error = false }: NoteCellProps) {
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const [draft, setDraft] = React.useState(value);
  const open = Boolean(anchor);

  const openEditor = (e: React.MouseEvent<HTMLElement>) => {
    setDraft(value);
    setAnchor(e.currentTarget);
  };
  const save = () => {
    onChange(draft.trim());
    setAnchor(null);
  };

  return (
    <>
      {value ? (
        <button
          type="button"
          onClick={openEditor}
          aria-label={`${ariaLabel}: ${value}. Edit.`}
          className="group flex w-full items-start gap-1.5 rounded-md text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          <span className="line-clamp-2 min-w-0 flex-1 text-body-sm text-text-primary [overflow-wrap:anywhere]">{value}</span>
          <EditOutlined
            sx={{ fontSize: 16 }}
            className="mt-0.5 shrink-0 text-icon-subtle opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
            aria-hidden
          />
        </button>
      ) : (
        <button
          type="button"
          onClick={openEditor}
          aria-label={`Add ${ariaLabel}`}
          className={[
            'inline-flex items-center gap-1 rounded-sm text-body-sm-medium hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
            error ? 'text-danger' : 'text-text-link',
          ].join(' ')}
        >
          <EditNoteOutlined sx={{ fontSize: 16 }} aria-hidden />
          Add {label}
        </button>
      )}

      <Popover
        open={open}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'left' }}
        transformOrigin={{ vertical: 'top', horizontal: 'left' }}
        slotProps={{ paper: { className: 'mt-1 w-[360px] rounded-lg border border-border p-3', elevation: 3 } }}
      >
        <TextArea
          label={label}
          rows={3}
          autoFocus
          inputProps={maxLength ? { maxLength } : undefined}
          placeholder={placeholder}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) save();
          }}
        />
        <div className="mt-3 flex justify-end gap-2">
          <Button variant="secondary" size="sm" onClick={() => setAnchor(null)}>
            Cancel
          </Button>
          <Button size="sm" onClick={save}>
            Save
          </Button>
        </div>
      </Popover>
    </>
  );
}

export default NoteCell;
