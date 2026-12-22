'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import DragIndicator from '@mui/icons-material/DragIndicator';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import KeyboardArrowDown from '@mui/icons-material/KeyboardArrowDown';
import KeyboardArrowUp from '@mui/icons-material/KeyboardArrowUp';
import LockOutlined from '@mui/icons-material/LockOutlined';
import ViewAgendaOutlined from '@mui/icons-material/ViewAgendaOutlined';
import ViewColumnOutlined from '@mui/icons-material/ViewColumnOutlined';
import { Menu, Switch, Tooltip } from '@ds/components';
import { FORM_FIELD_TYPES, fieldTypeLabel, isFullWidth, isSection, newField, type FormField, type FormFieldType } from '@/data/onboarding-forms';
import { FormFieldInput } from '../FormFieldInput';
import { DRAG_MIME, FieldTypeIcon, setFieldDragImage, type DragPayload } from './fieldMeta';
import { StandardSections } from './StandardSections';
import { FormSectionHeading, leadSectionTitle } from '../FormSections';

const GHOST_ID = '__ghost';

/**
 * Slides fields to their new place when the order changes, instead of jumping (FLIP: measure,
 * invert, play). Rects are measured after every render, so a panel opening never animates.
 */
function useFlip(container: React.RefObject<HTMLElement>, orderKey: string) {
  const rects = React.useRef(new Map<string, DOMRect>());
  const lastKey = React.useRef(orderKey);
  React.useLayoutEffect(() => {
    const root = container.current;
    if (!root) return;
    const els = Array.from(root.querySelectorAll<HTMLElement>('[data-flip-id]'));
    if (lastKey.current !== orderKey && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      els.forEach((el) => {
        const before = rects.current.get(el.dataset.flipId!);
        if (!before) return;
        const now = el.getBoundingClientRect();
        const dx = before.left - now.left;
        const dy = before.top - now.top;
        if (!dx && !dy) return;
        el.style.transition = 'none';
        el.style.transform = `translate(${dx}px, ${dy}px)`;
        requestAnimationFrame(() => {
          el.style.transition = 'transform 200ms cubic-bezier(0.2, 0, 0, 1)';
          el.style.transform = '';
        });
      });
    }
    lastKey.current = orderKey;
    rects.current = new Map(els.map((el) => [el.dataset.flipId!, el.getBoundingClientRect()]));
  });
}

/**
 * Where a drop would land, from the pointer: a slot in `base`, the form without the field being
 * dragged. Over the ghost itself it answers null, so the ghost stays put instead of chasing the
 * pointer as the fields around it slide.
 */
function slotFromPointer(e: React.DragEvent, base: FormField[], els: Map<string, HTMLElement>, ghostId: string | null): number | null {
  if (ghostId) {
    const g = els.get(ghostId)?.getBoundingClientRect();
    if (g && e.clientX >= g.left && e.clientX <= g.right && e.clientY >= g.top && e.clientY <= g.bottom) return null;
  }
  if (!base.length) return 0;
  let best: { i: number; d: number; r: DOMRect } | null = null;
  base.forEach((f, i) => {
    const el = els.get(f.id);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const dx = e.clientX < r.left ? r.left - e.clientX : e.clientX > r.right ? e.clientX - r.right : 0;
    const dy = e.clientY < r.top ? r.top - e.clientY : e.clientY > r.bottom ? e.clientY - r.bottom : 0;
    const d = dx * dx + dy * dy * 4;
    if (!best || d < best.d) best = { i, d, r };
  });
  if (!best) return base.length;
  const { i, r } = best as { i: number; d: number; r: DOMRect };
  if (!isFullWidth(base[i]) && e.clientY >= r.top && e.clientY <= r.bottom) return e.clientX > r.left + r.width / 2 ? i + 1 : i;
  return e.clientY > r.top + r.height / 2 ? i + 1 : i;
}

const typeMenu = (onPick: (t: FormFieldType) => void) =>
  FORM_FIELD_TYPES.map((t, i, all) => ({
    label: t.label,
    description: t.hint,
    icon: <FieldTypeIcon type={t.value} />,
    onClick: () => onPick(t.value),
    divider: i < all.length - 1 && all[i + 1].group !== t.group,
  }));

function ToolButton({ label, onClick, children, danger, pressed }: { label: string; onClick: () => void; children: React.ReactNode; danger?: boolean; pressed?: boolean }) {
  return (
    <Tooltip title={label}>
      <button
        type="button"
        aria-label={label}
        aria-pressed={pressed}
        onClick={(e) => {
          e.stopPropagation();
          onClick();
        }}
        className={`grid h-7 min-w-7 place-items-center rounded-md px-1 transition-colors ${
          danger ? 'text-icon hover:bg-[var(--ds-color-status-danger-subtle)] hover:text-[var(--ds-color-status-danger-fg)]' : pressed ? 'bg-surface-hover text-text-primary' : 'text-icon hover:bg-surface-hover'
        }`}
      >
        {children}
      </button>
    </Tooltip>
  );
}

/**
 * The form as requesters will see it, and the place it is built. The always-asked fields sit
 * locked on top; the form's own fields below can be picked, dragged, duplicated and removed
 * where they are. A faded copy shows where a dragged field will land before it is dropped.
 */
export function FormCanvas({
  fields,
  selectedId,
  typeNames,
  landedId,
  problems,
  drag,
  onSelect,
  onDragStart,
  onDragEnd,
  onDrop,
  onInsert,
  onToggleRequired,
  onToggleWidth,
  onMove,
  onDuplicate,
  onRemove,
}: {
  fields: FormField[];
  selectedId: string | null;
  /** The identity types that use this form, for the drawer's type field and the "{Type} Details" heading. */
  typeNames: string[];
  landedId: string | null;
  problems: Record<string, string | null>;
  drag: DragPayload | null;
  onSelect: (id: string | null) => void;
  onDragStart: (p: DragPayload) => void;
  onDragEnd: () => void;
  onDrop: (p: DragPayload, index: number) => void;
  onInsert: (type: FormFieldType, index: number) => void;
  onToggleRequired: (id: string) => void;
  onToggleWidth: (id: string) => void;
  onMove: (id: string, by: -1 | 1) => void;
  onDuplicate: (id: string) => void;
  onRemove: (id: string) => void;
}) {
  // Like the dashboard: while dragging, the field shows faded where it would land and the rest
  // slide aside to make room. `slot` is that place, counted in the form without the dragged field.
  const [slot, setSlot] = React.useState<number | null>(null);
  const grid = React.useRef<HTMLDivElement>(null);
  const els = React.useRef(new Map<string, HTMLElement>());

  React.useEffect(() => {
    if (!drag) setSlot(null);
  }, [drag]);

  const from = drag?.kind === 'move' ? fields.findIndex((f) => f.id === drag.id) : -1;
  const base = from >= 0 ? fields.filter((_, i) => i !== from) : fields;
  const newType = drag?.kind === 'new' ? drag.type : null;
  const ghost = React.useMemo(() => (newType ? { ...newField(newType), id: GHOST_ID } : null), [newType]);
  const ghostId = from >= 0 ? fields[from].id : ghost ? GHOST_ID : null;
  const view =
    slot == null || !drag
      ? fields
      : [...base.slice(0, slot), from >= 0 ? fields[from] : (ghost as FormField), ...base.slice(slot)];
  useFlip(grid, view.map((f) => f.id).join('|'));
  // Which grid column each field starts in, so a right-column field's toolbar opens leftward.
  const rightColumn = new Set<string>();
  view.reduce((col, f) => {
    if (isFullWidth(f)) return 0;
    if (col === 1) rightColumn.add(f.id);
    return col === 0 ? 1 : 0;
  }, 0);

  const over = (e: React.DragEvent) => {
    if (!drag) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = drag.kind === 'new' ? 'copy' : 'move';
    const next = slotFromPointer(e, base, els.current, slot == null ? null : ghostId);
    if (next != null) setSlot(next);
  };
  const drop = (e: React.DragEvent) => {
    e.preventDefault();
    let p = drag;
    if (!p) {
      try {
        p = JSON.parse(e.dataTransfer.getData(DRAG_MIME)) as DragPayload;
      } catch {
        p = null;
      }
    }
    const at = slot ?? slotFromPointer(e, base, els.current, null) ?? base.length;
    setSlot(null);
    // A slot counts the form without the moved field; onDrop counts it with it.
    if (p) onDrop(p, p.kind === 'move' && from >= 0 && at >= from ? at + 1 : at);
    onDragEnd();
  };

  return (
    <div
      className="ds-scroll min-h-0 min-w-0 flex-1 overflow-y-auto bg-subtle"
      onClick={() => onSelect(null)}
      // The same grain as the workflow canvas (FlowCanvas), so both builders read as one product.
      style={{
        backgroundImage: 'radial-gradient(var(--ds-color-border-default) 1px, transparent 1px)',
        backgroundSize: '20px 20px',
      }}
    >
      <style>{`@keyframes fb-land{0%{box-shadow:0 0 0 4px var(--ds-color-brand-subtle);background:var(--ds-color-brand-subtle)}100%{box-shadow:0 0 0 0 transparent;background:transparent}}`}</style>
      <div className="mx-auto w-full max-w-[760px] px-6 py-8">
        {/* The paper: what requesters get, at the width they get it. */}
        <div className="rounded-xl bg-surface p-6 shadow-sm ring-1 ring-border" onClick={(e) => e.stopPropagation()}>

          {/* Always asked: drawn as requesters see them, never editable. */}
          <section className="rounded-lg bg-subtle p-3" aria-label="Asked on every request">
            <div className="mb-3 flex items-center gap-2">
              <LockOutlined sx={{ fontSize: 16 }} className="text-icon-subtle" />
              <span className="shrink-0 text-body-sm-medium text-text-primary">Asked on every request</span>
            </div>
            <div aria-hidden className="pointer-events-none select-none opacity-70">
              <StandardSections typeNames={typeNames} />
            </div>
          </section>

          <div className="h-6" aria-hidden />
          {/* Fields before the first section sit under "{Type} Details" in the drawer, so they do here. */}
          {fields.length && !isSection(fields[0]) ? (
            <div className="mb-3 px-3">
              <FormSectionHeading heading={leadSectionTitle(typeNames[0])} />
            </div>
          ) : null}

          <div onDragOver={over} onDrop={drop} onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) setSlot(null);
          }}>
            {fields.length === 0 ? (
              <div
                className={`grid place-items-center rounded-lg border border-dashed px-6 py-12 text-center transition-colors ${
                  drag ? 'border-border-strong bg-subtle' : 'border-border-strong'
                }`}
              >
                <div>
                  <p className="text-body-strong text-text-primary">{drag ? 'Drop it here' : 'Nothing else asked yet'}</p>
                  <p className="mx-auto mt-1 max-w-sm text-body-sm text-text-secondary">
                    Drag a field from the library, or add one here. Requests already ask everything above.
                  </p>
                  {!drag ? (
                    <div className="mt-4 flex justify-center">
                      <Menu
                        searchable
                        searchPlaceholder="Search fields e.g. Date"
                        items={typeMenu((t) => onInsert(t, 0))}
                        trigger={
                          <button type="button" className="inline-flex items-center gap-1.5 rounded-md bg-surface px-3 py-1.5 text-body-sm-medium text-text-primary shadow-sm ring-1 ring-border hover:ring-border-strong">
                            <AddOutlined sx={{ fontSize: 16 }} /> Add a Field
                          </button>
                        }
                      />
                    </div>
                  ) : null}
                </div>
              </div>
            ) : (
              <div ref={grid} className="grid grid-cols-2 gap-x-4 gap-y-6">
                {view.map((f, i) => {
                  const on = f.id === selectedId && !drag;
                  // The ghost: the field being dragged, or the one being added, where it would land.
                  const moving = f.id === ghostId && !!drag;
                  const bad = moving ? null : problems[f.id];
                  return (
                    <div
                      key={f.id}
                      data-flip-id={f.id}
                      ref={(el) => {
                        if (el) els.current.set(f.id, el);
                        else els.current.delete(f.id);
                      }}
                      className={`group relative ${isFullWidth(f) ? 'col-span-2' : ''} ${isSection(f) && i > 0 ? 'mt-4' : ''}`}
                    >
                      <div
                        role="button"
                        tabIndex={0}
                        aria-pressed={on}
                        aria-label={`${f.label || 'Untitled Field'}, ${fieldTypeLabel(f.type)}${f.required ? ', required' : ''}`}
                        draggable
                        onDragStart={(e) => {
                          e.dataTransfer.effectAllowed = 'move';
                          e.dataTransfer.setData(DRAG_MIME, JSON.stringify({ kind: 'move', id: f.id }));
                          setFieldDragImage(e, f.label || 'Untitled Field');
                          onDragStart({ kind: 'move', id: f.id });
                        }}
                        onDragEnd={onDragEnd}
                        onClick={(e) => {
                          e.stopPropagation();
                          onSelect(f.id);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            onSelect(f.id);
                          }
                        }}
                        style={landedId === f.id ? { animation: 'fb-land 900ms ease-out' } : undefined}
                        className={`relative cursor-grab rounded-lg px-3 pb-3 pt-2.5 outline-none transition-[box-shadow,background-color,opacity] duration-150 active:cursor-grabbing ${
                          moving
                            ? 'pointer-events-none opacity-40'
                            : on
                              ? 'bg-surface ring-2 ring-brand'
                              : bad
                                ? 'ring-1 ring-[var(--ds-color-status-danger-border)] hover:bg-subtle'
                                : 'hover:bg-subtle hover:ring-1 hover:ring-border focus-visible:ring-2 focus-visible:ring-brand-subtle'
                        }`}
                      >
                        {/* The handle says "this moves"; the whole card is the drag target. */}
                        <span
                          aria-hidden
                          className={`absolute -left-5 top-1/2 -translate-y-1/2 text-icon-subtle transition-opacity ${on ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'}`}
                        >
                          <DragIndicator sx={{ fontSize: 18 }} />
                        </span>
                        <div className="pointer-events-none">
                          <FormFieldInput field={f} value="" onChange={() => undefined} />
                        </div>
                        {bad ? (
                          <p role="alert" className="mt-1.5 flex items-center gap-1 text-caption text-danger">
                            <ErrorOutline sx={{ fontSize: 14 }} /> {bad}
                          </p>
                        ) : null}
                        <span
                          className={`pointer-events-none absolute right-3 top-2.5 flex items-center gap-1 text-caption text-text-tertiary transition-opacity ${
                            on ? 'opacity-0' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <FieldTypeIcon type={f.type} size={14} /> {fieldTypeLabel(f.type)}
                        </span>
                      </div>

                      {/* Contextual toolbar: the quick changes, where the field is. */}
                      {on && !drag ? (
                        <div
                          className={`absolute bottom-full ${rightColumn.has(f.id) ? 'right-0' : 'left-0'} z-raised mb-1.5 flex items-center gap-0.5 whitespace-nowrap rounded-md bg-surface p-0.5 shadow-md ring-1 ring-border`}
                          onClick={(e) => e.stopPropagation()}
                        >
                          {/* A section heading takes no answer and always spans the row. */}
                          {!isSection(f) && (
                            <>
                              {/* A labelled switch says on or off at a glance, where a pressed text button did not. */}
                              <label className="flex h-7 cursor-pointer items-center gap-1.5 rounded-md px-1.5 text-caption-medium text-text-secondary hover:bg-surface-hover">
                                Required
                                <Switch
                                  checked={f.required}
                                  onChange={() => onToggleRequired(f.id)}
                                  inputProps={{ 'aria-label': 'Required' }}
                                />
                              </label>
                              <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
                              <ToolButton label={isFullWidth(f) ? 'Half Row' : 'Full Row'} onClick={() => onToggleWidth(f.id)}>
                                {isFullWidth(f) ? <ViewColumnOutlined sx={{ fontSize: 16 }} /> : <ViewAgendaOutlined sx={{ fontSize: 16 }} />}
                              </ToolButton>
                            </>
                          )}
                          <ToolButton label="Move Up" onClick={() => onMove(f.id, -1)}>
                            <KeyboardArrowUp sx={{ fontSize: 18 }} />
                          </ToolButton>
                          <ToolButton label="Move Down" onClick={() => onMove(f.id, 1)}>
                            <KeyboardArrowDown sx={{ fontSize: 18 }} />
                          </ToolButton>
                          <ToolButton label="Duplicate" onClick={() => onDuplicate(f.id)}>
                            <ContentCopyOutlined sx={{ fontSize: 15 }} />
                          </ToolButton>
                          <span className="mx-0.5 h-4 w-px bg-border" aria-hidden />
                          <ToolButton label="Remove" danger onClick={() => onRemove(f.id)}>
                            <DeleteOutline sx={{ fontSize: 16 }} />
                          </ToolButton>
                        </div>
                      ) : null}

                      {/* Quick add: a field right under this one, without a trip to the library. */}
                      {!drag ? (
                        <div className="absolute -bottom-[22px] left-1/2 z-raised flex -translate-x-1/2 opacity-0 transition-opacity focus-within:opacity-100 group-hover:opacity-100" onClick={(e) => e.stopPropagation()}>
                          <Menu
                            searchable
                            searchPlaceholder="Search fields e.g. Date"
                            items={typeMenu((t) => onInsert(t, i + 1))}
                            trigger={
                              <button
                                type="button"
                                aria-label={`Add a field after ${f.label || 'this field'}`}
                                className="flex h-5 w-5 items-center justify-center rounded-full bg-surface text-icon shadow-sm ring-1 ring-border hover:bg-surface-hover hover:text-text-primary hover:ring-border-strong"
                              >
                                <AddOutlined sx={{ fontSize: 14, display: 'block' }} />
                              </button>
                            }
                          />
                        </div>
                      ) : null}

                    </div>
                  );
                })}
                {/* The end of the form is a drop target too, and the plain way to add. */}
                <div className="col-span-2">
                  {drag ? (
                    <div
                      className="rounded-lg border border-dashed border-border-strong px-4 py-3 text-center text-caption text-text-tertiary"
                    >
                      Drop at the end of the form
                    </div>
                  ) : (
                    <Menu
                      searchable
                      searchPlaceholder="Search fields e.g. Date"
                      items={typeMenu((t) => onInsert(t, fields.length))}
                      trigger={
                        <button
                          type="button"
                          onClick={(e) => e.stopPropagation()}
                          className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-dashed border-border-strong px-4 py-3 text-body-sm-medium text-text-secondary transition-colors hover:bg-surface-hover hover:text-text-primary"
                        >
                          <AddOutlined sx={{ fontSize: 16 }} /> Add a Field
                        </button>
                      }
                    />
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
