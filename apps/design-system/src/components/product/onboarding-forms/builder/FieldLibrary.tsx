'use client';

import * as React from 'react';
import KeyboardDoubleArrowLeft from '@mui/icons-material/KeyboardDoubleArrowLeft';
import KeyboardDoubleArrowRight from '@mui/icons-material/KeyboardDoubleArrowRight';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import DragIndicator from '@mui/icons-material/DragIndicator';
import { Input, Tooltip, IconButton, Pressable } from '@ds/components';
import { FORM_FIELD_TYPES, type FormFieldGroup, type FormFieldType } from '@/data/onboarding-forms';
import { DRAG_MIME, FieldTypeIcon, setFieldDragImage, type DragPayload } from './fieldMeta';

const GROUPS: FormFieldGroup[] = ['Text', 'Choice', 'Date', 'Other', 'Layout'];

/**
 * The field library: every type the form can ask, grouped. Drag one onto the form to drop it
 * exactly where the line shows, or click it to add it under the selected field. Collapses to an
 * icon rail so the form gets the room once the admin knows the types.
 */
export function FieldLibrary({
  collapsed,
  onToggle,
  onAdd,
  onDragStart,
  onDragEnd,
}: {
  collapsed: boolean;
  onToggle: () => void;
  onAdd: (type: FormFieldType) => void;
  onDragStart: (p: DragPayload) => void;
  onDragEnd: () => void;
}) {
  const [query, setQuery] = React.useState('');
  const q = query.trim().toLowerCase();
  const matches = FORM_FIELD_TYPES.filter((t) => !q || t.label.toLowerCase().includes(q) || t.hint.toLowerCase().includes(q));

  const drag = (type: FormFieldType, label: string) => ({
    draggable: true,
    onDragStart: (e: React.DragEvent) => {
      e.dataTransfer.effectAllowed = 'copy';
      e.dataTransfer.setData(DRAG_MIME, JSON.stringify({ kind: 'new', type }));
      setFieldDragImage(e, `+ ${label}`);
      onDragStart({ kind: 'new', type });
    },
    onDragEnd,
  });

  if (collapsed) {
    return (
      <aside aria-label="Field Library" className="flex w-14 shrink-0 flex-col items-center gap-1 border-r border-border bg-surface py-3">
        <Tooltip title="Show Field Library" placement="right">
          <IconButton
            size="md"
            tooltip={false} label="Show Field Library"
            icon={<KeyboardDoubleArrowRight />}
            onClick={onToggle}
            className="mb-2"
          />
        </Tooltip>
        {FORM_FIELD_TYPES.map((t) => (
          <Tooltip key={t.value} title={`${t.label}: drag onto the form, or click to add`} placement="right">
            <IconButton
              size="md"
              label={`Add ${t.label}`}
              tooltip={false}
              icon={<FieldTypeIcon type={t.value} />}
              {...drag(t.value, t.label)}
              onClick={() => onAdd(t.value)}
              className="cursor-grab active:cursor-grabbing"
            />
          </Tooltip>
        ))}
      </aside>
    );
  }

  return (
    <aside aria-label="Field Library" className="flex w-[248px] shrink-0 flex-col border-r border-border bg-surface">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-body-sm-strong text-text-primary">Fields</h2>
        <IconButton label="Hide Field Library" icon={<KeyboardDoubleArrowLeft />} onClick={onToggle} />
      </div>
      <div className="px-3 pb-3 pt-3">
        <Input
          size="sm"
          placeholder="Search fields e.g. Date"
          aria-label="Search Fields"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          startAdornment={<SearchOutlined sx={{ fontSize: 16 }} />}
        />
      </div>
      <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-3 pb-4">
        {matches.length === 0 ? (
          <p className="px-1 text-caption text-text-secondary">No field type matches “{query.trim()}”.</p>
        ) : (
          GROUPS.map((g) => {
            const items = matches.filter((t) => t.group === g);
            if (!items.length) return null;
            return (
              <section key={g} className="mb-3">
                <h3 className="mb-1.5 px-1 text-overline uppercase text-text-tertiary">{g}</h3>
                <ul className="flex flex-col gap-2">
                  {items.map((t) => (
                    <li key={t.value}>
                      <Pressable
                        look="card"
                        corner="lg"
                        raised
                        {...drag(t.value, t.label)}
                        onClick={() => onAdd(t.value)}
                        title={t.hint}
                        className="group flex w-full cursor-grab items-center gap-2.5 px-2.5 py-2 active:cursor-grabbing"
                      >
                        <span className="grid h-7 w-7 shrink-0 place-items-center rounded-md bg-subtle text-icon">
                          <FieldTypeIcon type={t.value} size={17} />
                        </span>
                        <span className="min-w-0 flex-1 truncate text-body-sm-strong text-text-primary">{t.label}</span>
                        <DragIndicator sx={{ fontSize: 16 }} className="shrink-0 text-text-disabled opacity-60 transition-opacity group-hover:opacity-100" />
                      </Pressable>
                    </li>
                  ))}
                </ul>
              </section>
            );
          })
        )}
      </div>
    </aside>
  );
}
