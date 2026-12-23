'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import RedoOutlined from '@mui/icons-material/RedoOutlined';
import SaveOutlined from '@mui/icons-material/SaveOutlined';
import UndoOutlined from '@mui/icons-material/UndoOutlined';
import { Avatar, Button, Dialog, SegmentedControl, StatusChip, Tooltip, useToast } from '@ds/components';
import { DetailNotFound, DetailShellSkeleton } from '@/components/product/directory';
import { SettingsDenied, useAdminSettings } from '@/components/product/settings/SettingsChrome';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { activateTypeForm, getIdentityType, onboardingFormOf, type IdentityType } from '@/data/external-onboarding';
import {
  activeVersion,
  copyField,
  deleteOnboardingForm,
  draftVersion,
  fieldProblem,
  newField,
  nextVersionNumber,
  isFullWidth,
  saveFormDraft,
  type FormField,
  type FormFieldType,
  type OnboardingForm,
} from '@/data/onboarding-forms';
import { TYPES_HREF, chooseFormHref, formActivation, typeHref } from './labels';
import { FieldInspector } from './builder/FieldInspector';
import { FieldLibrary } from './builder/FieldLibrary';
import { FormCanvas } from './builder/FormCanvas';
import { FormReadOnlyCanvas } from './builder/FormReadOnlyCanvas';
import { FormVersionsPanel } from './builder/FormVersionsPanel';
import { RequesterPreview } from './builder/RequesterPreview';
import type { DragPayload } from './builder/fieldMeta';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.closest('[role="dialog"], [role="menu"], [role="listbox"]') !== null);

const SLIDE_MS = 300;

/**
 * Slides the settings in and out, and the canvas over with them, so the form does not jump when a
 * field is clicked. The last settings stay drawn while closing. Going from one field to another
 * keeps the width, so nothing moves.
 */
function SettingsSlot({ width, children }: { width: number; children: React.ReactNode }) {
  const last = React.useRef<React.ReactNode>(null);
  const [, clear] = React.useReducer((n: number) => n + 1, 0);
  if (children) last.current = children;
  const open = Boolean(children);
  React.useEffect(() => {
    if (open) return;
    const t = window.setTimeout(() => {
      last.current = null;
      clear();
    }, SLIDE_MS);
    return () => window.clearTimeout(t);
  }, [open]);
  return (
    <div
      className={`flex shrink-0 overflow-clip bg-surface transition-[width] ease-[cubic-bezier(0.2,0,0,1)] motion-reduce:transition-none ${open ? '' : 'pointer-events-none'}`}
      style={{ width, transitionDuration: `${SLIDE_MS}ms` }}
      aria-hidden={!open}
    >
      {children ?? last.current}
    </div>
  );
}

/**
 * The form builder, canvas first. The form sits in the middle the way requesters will get it;
 * the field library is a slim rail on the left (drag from it, or click); a field's settings open
 * beside the form only while a field is selected. Preview swaps the canvas for the requester's
 * view, fillable. Edits go into the form's one Draft; Save & activate makes it what requesters get.
 *
 * Until a version is active the form can be saved or activated as it is: keeping a prebuilt form
 * unchanged is a choice too. Leaving right after choosing one, or with changes, asks what to do with it.
 */
export function FormBuilder({ typeId }: { typeId: string }) {
  const allowed = useAdminSettings();
  const router = useRouter();
  // Another version's fields to start from, for "Edit as New".
  const params = useSearchParams();
  const from = params.get('from');
  const fresh = params.get('new') === '1';
  const toast = useToast();
  const [form, setForm] = React.useState<OnboardingForm | null | undefined>(undefined);
  const [type, setType] = React.useState<IdentityType | undefined>(undefined);
  const [fields, setFields] = React.useState<FormField[]>([]);
  const [past, setPast] = React.useState<FormField[][]>([]);
  const [future, setFuture] = React.useState<FormField[][]>([]);
  const lastCoalesce = React.useRef<{ key: string; at: number } | null>(null);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [focusLabelFor, setFocusLabelFor] = React.useState<string | null>(null);
  const [landedId, setLandedId] = React.useState<string | null>(null);
  const [drag, setDrag] = React.useState<DragPayload | null>(null);
  const [mode, setMode] = React.useState<'build' | 'preview'>('build');
  const [libraryCollapsed, setLibraryCollapsed] = React.useState(false);
  // Hidden settings come back when a field is clicked or added, as in the workflow builder.
  const [settingsCollapsed, setSettingsCollapsed] = React.useState(false);
  const [publishOpen, setPublishOpen] = React.useState(false);
  const [leaveOpen, setLeaveOpen] = React.useState(false);
  // Browsing versions takes the library's place and draws the picked version read-only. The fields
  // being edited wait untouched underneath.
  const [versionsOpen, setVersionsOpen] = React.useState(false);
  const [versionId, setVersionId] = React.useState<string | null>(null);

  // `keep` holds on to the fields being edited, e.g. after copying an old version in.
  const load = React.useCallback(
    (keep?: FormField[]) => {
      const owner = getIdentityType(typeId);
      const f = owner?.identityClass === 'external' ? onboardingFormOf(owner) : null;
      setType(owner);
      if (owner?.identityClass === 'external' && !f) {
        router.replace(chooseFormHref(typeId));
        return;
      }
      setForm(f);
      if (!f) return;
      const base = (draftVersion(f) ?? activeVersion(f) ?? f.versions[0]).fields;
      const source = f.versions.find((v) => v.id === from);
      setFields(keep ?? structuredClone(source?.fields ?? base));
      // One undo step back to what the editor would have opened with.
      if (source && !keep) setPast([structuredClone(base)]);
    },
    [typeId, from, router],
  );
  React.useEffect(() => load(), [load]);

  useSetBreadcrumbs([
    { label: 'System Settings', href: '/iga/configurations' },
    { label: 'Identity Types', href: TYPES_HREF },
    { label: type?.name ?? 'Identity Type', href: typeHref(typeId, 'form') },
    { label: 'Edit Form' },
  ]);

  /**
   * Every change goes through here so it can be undone. Typing in one setting of one field
   * folds into a single step, so Undo takes back a word, not a letter.
   */
  const commit = React.useCallback(
    (next: FormField[], coalesceKey?: string) => {
      const now = Date.now();
      const fold = coalesceKey && lastCoalesce.current?.key === coalesceKey && now - lastCoalesce.current.at < 1200;
      if (!fold) setPast((p) => [...p.slice(-49), fields]);
      lastCoalesce.current = coalesceKey ? { key: coalesceKey, at: now } : null;
      setFuture([]);
      setFields(next);
    },
    [fields],
  );
  const undo = React.useCallback(() => {
    if (!past.length) return;
    setFuture((f) => [fields, ...f]);
    setFields(past[past.length - 1]);
    setPast((p) => p.slice(0, -1));
    lastCoalesce.current = null;
  }, [past, fields]);
  const redo = React.useCallback(() => {
    if (!future.length) return;
    setPast((p) => [...p, fields]);
    setFields(future[0]);
    setFuture((f) => f.slice(1));
    lastCoalesce.current = null;
  }, [future, fields]);

  const land = (id: string) => {
    setLandedId(id);
    window.setTimeout(() => setLandedId((cur) => (cur === id ? null : cur)), 950);
  };

  const insert = React.useCallback(
    (type: FormFieldType, index: number, width?: 'half' | 'full') => {
      const f = { ...newField(type), ...(width && type !== 'section' ? { width } : {}) };
      const next = [...fields];
      next.splice(Math.max(0, Math.min(index, next.length)), 0, f);
      commit(next);
      setSelectedId(f.id);
      setFocusLabelFor(f.id);
      setSettingsCollapsed(false);
      land(f.id);
    },
    [fields, commit],
  );
  const moveTo = React.useCallback(
    (id: string, index: number) => {
      const from = fields.findIndex((f) => f.id === id);
      if (from < 0) return;
      const to = index > from ? index - 1 : index;
      if (to === from) return;
      const next = [...fields];
      const [x] = next.splice(from, 1);
      next.splice(to, 0, x);
      commit(next);
      setSelectedId(id);
      land(id);
    },
    [fields, commit],
  );
  const moveBy = React.useCallback(
    (id: string, by: -1 | 1) => {
      const i = fields.findIndex((f) => f.id === id);
      const j = i + by;
      if (i < 0 || j < 0 || j >= fields.length) return;
      moveTo(id, by > 0 ? j + 1 : j);
    },
    [fields, moveTo],
  );
  const duplicate = React.useCallback(
    (id: string) => {
      const i = fields.findIndex((f) => f.id === id);
      if (i < 0) return;
      const copy = copyField(fields[i]);
      const next = [...fields];
      next.splice(i + 1, 0, copy);
      commit(next);
      setSelectedId(copy.id);
      setFocusLabelFor(copy.id);
      setSettingsCollapsed(false);
      land(copy.id);
    },
    [fields, commit],
  );
  const remove = React.useCallback(
    (id: string) => {
      const i = fields.findIndex((f) => f.id === id);
      if (i < 0) return;
      const gone = fields[i];
      const next = fields.filter((f) => f.id !== id);
      commit(next);
      setSelectedId(next[Math.min(i, next.length - 1)]?.id ?? null);
      toast.info(`“${gone.label.trim() || 'Untitled Field'}” removed. Press Ctrl+Z to bring it back.`);
    },
    [fields, commit, toast],
  );
  const patch = React.useCallback(
    (id: string, p: Partial<FormField>) => {
      commit(
        fields.map((f) => (f.id === id ? { ...f, ...p } : f)),
        `${id}:${Object.keys(p).sort().join(',')}`,
      );
    },
    [fields, commit],
  );

  // Keyboard: the canvas works without the mouse, and never steals keys from a text field.
  React.useEffect(() => {
    if (mode !== 'build') return;
    const onKey = (e: KeyboardEvent) => {
      // Browsing versions is read-only: Escape goes back to the editor, nothing else edits.
      if (versionsOpen) {
        if (e.key === 'Escape' && !document.querySelector('[role="dialog"], [role="menu"]')) setVersionsOpen(false);
        return;
      }
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !typing(e.target)) {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y' && !typing(e.target)) {
        e.preventDefault();
        redo();
        return;
      }
      if (e.key === 'Escape' && selectedId && !document.querySelector('[role="dialog"], [role="menu"]')) {
        setSelectedId(null);
        return;
      }
      if (!selectedId || typing(e.target)) return;
      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        remove(selectedId);
      } else if (mod && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicate(selectedId);
      } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown')) {
        e.preventDefault();
        moveBy(selectedId, e.key === 'ArrowUp' ? -1 : 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mode, versionsOpen, selectedId, undo, redo, remove, duplicate, moveBy]);

  if (!allowed) return <SettingsDenied />;
  if (form === undefined) return <DetailShellSkeleton />;
  if (form === null || !type) return <DetailNotFound title="Identity Type Not Found" backHref={TYPES_HREF} backLabel="Back to Identity Types" />;

  const live = activeVersion(form);
  const draft = draftVersion(form);
  const base = draft ?? live ?? form.versions[0];
  const dirty = !same(fields, base.fields);
  // The System version is never changed, so the first edit to it opens the next version.
  const nextNumber = draft && !(draft.system && dirty) ? draft.number : nextVersionNumber(form);
  const problems = Object.fromEntries(fields.map((f) => [f.id, fieldProblem(f)]));
  const problem = Object.values(problems).find(Boolean) ?? null;
  const selected = fields.find((f) => f.id === selectedId) ?? null;

  // A deleted version falls back to the active one.
  const viewed = versionsOpen ? (form.versions.find((v) => v.id === versionId) ?? live ?? base) : null;
  // Untouched, the editor shows the version requests use; the first change opens the next one.
  const shown = viewed ?? (draft || dirty ? null : base);
  const toggleVersions = () => {
    setVersionId(null);
    setSelectedId(null);
    setDrag(null);
    setMode('build');
    setVersionsOpen(!versionsOpen);
  };

  const versionsBlock = versionsOpen ? 'Close versions to save your changes.' : null;
  const publishBlock = versionsBlock ?? problem ?? (live && !draft && !dirty ? 'Change a field to activate a new version.' : null);
  const saveBlock = versionsBlock ?? (live && !dirty ? 'No changes to save.' : null);
  const typeNames = [type.name];
  const clean = () =>
    dirty ? fields.map((f) => ({ ...f, label: f.label.trim(), options: f.options?.map((o) => o.trim()).filter(Boolean) })) : base.fields;
  const toTab = () => router.push(typeHref(typeId, 'form'));
  const leaving = fresh && !live ? 'fresh' : dirty ? 'dirty' : null;

  const saveDraft = () => {
    saveFormDraft(typeId, clean());
    toast.success(`Version ${nextNumber} saved as a draft.`);
    toTab();
  };
  const activation = formActivation(type, nextNumber, live?.number);
  const publish = () => {
    const saved = saveFormDraft(typeId, clean());
    const next = saved && draftVersion(saved);
    if (next) activateTypeForm(typeId, next.id);
    setPublishOpen(false);
    toast.success(activation.done);
    toTab();
  };

  const gated = (block: string | null, button: React.ReactElement) => (block ? <Tooltip title={block}>{button}</Tooltip> : button);
  const iconButton = (label: string, onClick: () => void, disabled: boolean, icon: React.ReactNode) => (
    <Tooltip title={label}>
      <span>
        <button
          type="button"
          aria-label={label}
          onClick={onClick}
          disabled={disabled}
          className="grid h-8 w-8 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover disabled:pointer-events-none disabled:opacity-40"
        >
          {icon}
        </button>
      </span>
    </Tooltip>
  );

  return (
    <>
      <div className="ds-bleed-x -my-6 flex h-[calc(100%+3rem)] flex-col">
        {/* The editor's own bar, as in the workflow editor: who on the left, the Build / Preview
            switch dead centre, the saves on the right. Short of room, the name gives way first. */}
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(max-content,1fr)] items-center gap-4 border-b border-border bg-canvas px-5 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => (leaving ? setLeaveOpen(true) : toTab())}
              aria-label={leaving === 'fresh' ? 'Back to Select Form' : 'Back to Onboarding Form'}
              className="grid h-8 w-8 place-items-center rounded-md text-icon hover:bg-surface-hover"
            >
              <ArrowBackOutlined sx={{ fontSize: 20 }} />
            </button>
            <Avatar name={type.name} size="sm" kind="entity" />
            <span className="flex min-w-0 items-baseline">
              <span className="truncate text-h5 text-text-primary">{type.name}</span>
              <span className="mx-1.5 shrink-0 text-body text-text-disabled" aria-hidden>
                –
              </span>
              <span className="shrink-0 text-body text-text-tertiary">Version {shown?.number ?? nextNumber}</span>
            </span>
            {shown?.status === 'active' ? (
              <StatusChip intent="success" label="Active" />
            ) : shown?.status === 'inactive' ? (
              <StatusChip intent="neutral" label="Inactive" />
            ) : (
              <StatusChip intent="warning" label="Draft" />
            )}
          </div>
          <SegmentedControl
            variant="inline"
            ariaLabel="Builder view"
            value={mode}
            onChange={(v) => {
              setMode(v as 'build' | 'preview');
              setVersionsOpen(false);
              setDrag(null);
            }}
            options={[
              { value: 'build', label: 'Build' },
              { value: 'preview', label: 'Preview' },
            ]}
          />
          <div className="flex items-center justify-end gap-2">
            {mode === 'build' && !versionsOpen ? (
              <span className="mr-1 flex items-center">
                {iconButton('Undo (Ctrl+Z)', undo, !past.length, <UndoOutlined sx={{ fontSize: 18 }} />)}
                {iconButton('Redo (Ctrl+Shift+Z)', redo, !future.length, <RedoOutlined sx={{ fontSize: 18 }} />)}
              </span>
            ) : null}
            <Button
              variant="secondary"
              startIcon={<HistoryOutlined />}
              aria-pressed={versionsOpen}
              sx={versionsOpen ? { backgroundColor: 'var(--ds-color-surface-hover)', borderColor: 'var(--ds-color-border-strong)' } : undefined}
              onClick={toggleVersions}
            >
              Versions
            </Button>
            {gated(
              saveBlock,
              <Button variant="secondary" startIcon={<SaveOutlined />} disabled={Boolean(saveBlock)} onClick={saveDraft}>
                Save
              </Button>,
            )}
            {gated(
              publishBlock,
              <Button startIcon={<CheckCircleOutlined />} disabled={Boolean(publishBlock)} onClick={() => setPublishOpen(true)}>
                Save &amp; activate
              </Button>,
            )}
          </div>
        </div>

        {mode === 'preview' ? (
          <RequesterPreview fields={fields} typeNames={typeNames} />
        ) : versionsOpen ? (
          <div className="flex min-h-0 flex-1">
            <FormVersionsPanel
              form={form}
              selectedId={viewed?.id ?? null}
              onSelect={setVersionId}
              onClose={toggleVersions}
              onChanged={() => load(dirty ? fields : undefined)}
              onCopy={(version) => {
                commit(structuredClone(version.fields));
                toggleVersions();
                toast.info(`The fields of Version ${version.number} are in the editor. Save to keep them.`);
              }}
            />
            <div className="min-w-0 flex-1">
              <FormReadOnlyCanvas startAtFields fields={viewed?.fields ?? []} typeNames={typeNames} />
            </div>
          </div>
        ) : (
          <div className="flex min-h-0 flex-1">
            <FieldLibrary
              collapsed={libraryCollapsed}
              onToggle={() => setLibraryCollapsed((c) => !c)}
              onAdd={(type) => {
                const i = selectedId ? fields.findIndex((f) => f.id === selectedId) + 1 : fields.length;
                insert(type, i);
              }}
              onDragStart={setDrag}
              onDragEnd={() => setDrag(null)}
            />
            <FormCanvas
              fields={fields}
              selectedId={selectedId}
              typeNames={typeNames}
              landedId={landedId}
              problems={problems}
              drag={drag}
              onSelect={(id) => {
                setSelectedId(id);
                setFocusLabelFor(null);
                setSettingsCollapsed(false);
              }}
              onDragStart={setDrag}
              onDragEnd={() => setDrag(null)}
              onDrop={(p, index) => (p.kind === 'new' ? insert(p.type, index) : moveTo(p.id, index))}
              onInsert={insert}
              onToggleRequired={(id) => {
                const f = fields.find((x) => x.id === id);
                if (f) patch(id, { required: !f.required });
              }}
              onToggleWidth={(id) => {
                const f = fields.find((x) => x.id === id);
                if (f) patch(id, { width: isFullWidth(f) ? 'half' : 'full' });
              }}
              onMove={moveBy}
              onDuplicate={duplicate}
              onRemove={remove}
            />
            <SettingsSlot width={!selected ? 0 : settingsCollapsed ? 44 : 340}>
              {selected ? (
                <FieldInspector
                  key={selected.id}
                  field={selected}
                  autoFocusLabel={focusLabelFor === selected.id}
                  onChange={(p) => patch(selected.id, p)}
                  collapsed={settingsCollapsed}
                  onToggle={() => setSettingsCollapsed((c) => !c)}
                  onDuplicate={() => duplicate(selected.id)}
                  onRemove={() => remove(selected.id)}
                />
              ) : null}
            </SettingsSlot>
          </div>
        )}
      </div>

      <Dialog
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={activation.title}
        confirmLabel="Activate"
        onConfirm={publish}
      >
        {activation.body}
      </Dialog>

      {/* Right after choosing a form, Back means choosing another; keeping this one is the header's Save. */}
      {leaving === 'fresh' ? (
        <Dialog
          open={leaveOpen}
          onClose={() => setLeaveOpen(false)}
          title="Select Another Form?"
          cancelLabel="Keep Editing"
          confirmLabel="Select Another Form"
          onConfirm={() => {
            deleteOnboardingForm(typeId);
            router.push(chooseFormHref(typeId));
          }}
        >
          {dirty ? 'The changes you made to this form will be lost.' : 'You will go back to the list of forms.'} To keep this form, use Save instead.
        </Dialog>
      ) : (
        <Dialog
          open={leaveOpen}
          onClose={() => setLeaveOpen(false)}
          title="Leave Without Saving?"
          cancelLabel="Keep Editing"
          secondaryAction={{ label: 'Discard', onClick: toTab }}
          confirmLabel="Save"
          onConfirm={saveDraft}
        >
          Save your changes to finish later, or discard them.
        </Dialog>
      )}
    </>
  );
}
