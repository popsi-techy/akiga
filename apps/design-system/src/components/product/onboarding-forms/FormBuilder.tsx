'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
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
import { listIdentityTypes, type IdentityType } from '@/data/external-onboarding';
import {
  activeVersion,
  copyField,
  draftVersion,
  fieldProblem,
  getOnboardingForm,
  isFullWidth,
  newField,
  nextVersionNumber,
  publishFormDraft,
  saveFormDraft,
  type FormField,
  type FormFieldType,
  type OnboardingForm,
} from '@/data/onboarding-forms';
import { FormVersionsDrawer } from './FormVersionsDrawer';
import { FORMS_HREF, formHref } from './labels';
import { FieldInspector } from './builder/FieldInspector';
import { FieldLibrary } from './builder/FieldLibrary';
import { FormCanvas } from './builder/FormCanvas';
import { RequesterPreview } from './builder/RequesterPreview';
import type { DragPayload } from './builder/fieldMeta';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(t.tagName) || t.closest('[role="dialog"], [role="menu"], [role="listbox"]') !== null);

/**
 * The form builder, canvas first. The form sits in the middle the way requesters will get it;
 * the field library is a slim rail on the left (drag from it, or click); a field's settings open
 * beside the form only while a field is selected. Preview swaps the canvas for the requester's
 * view, fillable. Edits go into the form's one Draft; Save & activate makes it what requesters get.
 */
export function FormBuilder({ formId, fromVersionId }: { formId: string; fromVersionId?: string }) {
  const allowed = useAdminSettings();
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = React.useState<OnboardingForm | null | undefined>(undefined);
  const [usedBy, setUsedBy] = React.useState<IdentityType[]>([]);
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
  const [publishOpen, setPublishOpen] = React.useState(false);
  const [versionsOpen, setVersionsOpen] = React.useState(false);

  // `keep` holds on to the fields being edited, e.g. after copying an old version in.
  const load = React.useCallback(
    (keep?: FormField[]) => {
      const f = getOnboardingForm(formId) ?? null;
      setForm(f);
      setUsedBy(listIdentityTypes().filter((t) => t.formId === formId));
      if (!f) return;
      const from = fromVersionId ? f.versions.find((v) => v.id === fromVersionId) : undefined;
      const base = (from ?? draftVersion(f) ?? activeVersion(f))?.fields ?? [];
      setFields(keep ?? structuredClone(base));
    },
    [formId, fromVersionId],
  );
  React.useEffect(() => load(), [load]);

  useSetBreadcrumbs([
    { label: 'System Settings', href: '/iga/configurations' },
    { label: 'Onboarding Forms', href: FORMS_HREF },
    { label: form?.name ?? 'Form', href: formHref(formId) },
    { label: 'Form Builder' },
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
    (type: FormFieldType, index: number) => {
      const f = newField(type);
      const next = [...fields];
      next.splice(Math.max(0, Math.min(index, next.length)), 0, f);
      commit(next);
      setSelectedId(f.id);
      setFocusLabelFor(f.id);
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
  }, [mode, selectedId, undo, redo, remove, duplicate, moveBy]);

  if (!allowed) return <SettingsDenied />;
  if (form === undefined) return <DetailShellSkeleton />;
  if (form === null) return <DetailNotFound title="Form Not Found" backHref={FORMS_HREF} backLabel="Back to Onboarding Forms" />;

  const live = activeVersion(form);
  const draft = draftVersion(form);
  const base = draft ?? live;
  const dirty = !same(fields, base?.fields ?? []);
  const nextNumber = draft?.number ?? nextVersionNumber(form);
  const problems = Object.fromEntries(fields.map((f) => [f.id, fieldProblem(f)]));
  const problem = Object.values(problems).find(Boolean) ?? null;
  const selected = fields.find((f) => f.id === selectedId) ?? null;

  const publishBlock = problem ?? (!draft && !dirty ? 'Change a field to activate a new version.' : null);
  const saveBlock = !dirty ? 'No changes to save.' : null;
  const typeNames = usedBy.map((t) => t.name).join(', ');
  const clean = () => fields.map((f) => ({ ...f, label: f.label.trim(), options: f.options?.map((o) => o.trim()).filter(Boolean) }));

  const saveDraft = () => {
    saveFormDraft(form.id, clean());
    toast.success(`Version ${nextNumber} saved as a draft.`);
    router.push(formHref(form.id));
  };
  const publish = () => {
    saveFormDraft(form.id, clean());
    publishFormDraft(form.id);
    setPublishOpen(false);
    toast.success(`Version ${nextNumber} saved and activated.`);
    router.push(formHref(form.id));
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
            switch dead centre, the saves on the right. */}
        <div className="grid shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-4 border-b border-border bg-canvas px-5 py-2.5">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => router.push(formHref(form.id))}
              aria-label="Back to Form Details"
              className="grid h-8 w-8 place-items-center rounded-md text-icon hover:bg-surface-hover"
            >
              <ArrowBackOutlined sx={{ fontSize: 20 }} />
            </button>
            <Avatar name={form.name} size="sm" kind="entity" />
            <span className="flex min-w-0 items-baseline">
              <span className="truncate text-h5 text-text-primary">{form.name}</span>
              <span className="mx-1.5 shrink-0 text-body text-text-disabled" aria-hidden>
                –
              </span>
              <span className="shrink-0 text-body text-text-tertiary">Version {nextNumber}</span>
            </span>
            <StatusChip intent="warning" label="Draft" />
          </div>
          <SegmentedControl
            variant="inline"
            ariaLabel="Builder view"
            value={mode}
            onChange={(v) => {
              setMode(v as 'build' | 'preview');
              setDrag(null);
            }}
            options={[
              { value: 'build', label: 'Build' },
              { value: 'preview', label: 'Preview' },
            ]}
          />
          <div className="flex items-center justify-end gap-2">
            {mode === 'build' ? (
              <span className="mr-1 flex items-center">
                {iconButton('Undo (Ctrl+Z)', undo, !past.length, <UndoOutlined sx={{ fontSize: 18 }} />)}
                {iconButton('Redo (Ctrl+Shift+Z)', redo, !future.length, <RedoOutlined sx={{ fontSize: 18 }} />)}
              </span>
            ) : null}
            <Button variant="secondary" startIcon={<HistoryOutlined />} onClick={() => setVersionsOpen(true)}>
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
          <RequesterPreview fields={fields} typeNames={usedBy.map((t) => t.name)} />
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
              typeNames={usedBy.map((t) => t.name)}
              landedId={landedId}
              problems={problems}
              drag={drag}
              onSelect={(id) => {
                setSelectedId(id);
                setFocusLabelFor(null);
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
            {selected ? (
              <FieldInspector
                key={selected.id}
                field={selected}
                autoFocusLabel={focusLabelFor === selected.id}
                onChange={(p) => patch(selected.id, p)}
                onClose={() => setSelectedId(null)}
                onDuplicate={() => duplicate(selected.id)}
                onRemove={() => remove(selected.id)}
              />
            ) : null}
          </div>
        )}
      </div>

      <Dialog
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={`Activate Version ${nextNumber}?`}
        confirmLabel="Save &amp; activate"
        onConfirm={publish}
      >
        {usedBy.length
          ? `New requests for ${typeNames} use Version ${nextNumber}. Submitted requests keep the version they were filled in against.`
          : `Version ${nextNumber} becomes the active version. No identity type uses this form yet.`}
      </Dialog>

      <FormVersionsDrawer
        open={versionsOpen}
        form={form}
        onClose={() => setVersionsOpen(false)}
        onChanged={() => load(dirty ? fields : undefined)}
        onCopy={(version) => {
          commit(structuredClone(version.fields));
          setSelectedId(null);
          setVersionsOpen(false);
          toast.info(`The fields of Version ${version.number} are in the editor. Save to keep them.`);
        }}
      />
    </>
  );
}
