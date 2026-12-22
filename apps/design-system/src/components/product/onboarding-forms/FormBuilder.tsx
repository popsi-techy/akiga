'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AddOutlined from '@mui/icons-material/AddOutlined';
import ArrowDownwardOutlined from '@mui/icons-material/ArrowDownwardOutlined';
import ArrowUpwardOutlined from '@mui/icons-material/ArrowUpwardOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import DragIndicator from '@mui/icons-material/DragIndicator';
import EditOutlined from '@mui/icons-material/EditOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import ListAlt from '@mui/icons-material/ListAlt';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PublishOutlined from '@mui/icons-material/PublishOutlined';
import SettingsIcon from '@mui/icons-material/Settings';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import Visibility from '@mui/icons-material/Visibility';
import {
  Avatar,
  Button,
  Card,
  Checkbox,
  Dialog,
  EmptyState,
  InfoBanner,
  Input,
  Menu,
  Select,
  StatusChip,
  TextAction,
  Tooltip,
  useToast,
} from '@ds/components';
import { DetailNotFound, DetailShell, DetailShellSkeleton } from '@/components/product/directory';
import { SettingsDenied, useAdminSettings } from '@/components/product/settings/SettingsChrome';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { listIdentityTypes, type IdentityType } from '@/data/external-onboarding';
import {
  activeVersion,
  ALWAYS_ASKED,
  createOnboardingForm,
  deleteOnboardingForm,
  draftVersion,
  FORM_FIELD_TYPES,
  fieldProblem,
  fieldTypeLabel,
  getOnboardingForm,
  newField,
  nextVersionNumber,
  publishFormDraft,
  saveFormDraft,
  type FormField,
  type FormFieldType,
  type OnboardingForm,
} from '@/data/onboarding-forms';
import { FormDetailsDrawer } from './FormDetailsDrawer';
import { FormFieldInput } from './FormFieldInput';
import { FormVersionsDrawer } from './FormVersionsDrawer';
import { FORMS_HREF, formHref, VersionChip } from './labels';

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The form builder: the fields on the left (the always-asked ones locked on top, the form's own
 * below, in order), the chosen field's settings in the middle, and what requesters will see on the
 * right. Edits go into the form's one Draft; publishing it makes it the version requesters get.
 */
export function FormBuilder({ formId }: { formId: string }) {
  const allowed = useAdminSettings();
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = React.useState<OnboardingForm | null | undefined>(undefined);
  const [usedBy, setUsedBy] = React.useState<IdentityType[]>([]);
  const [fields, setFields] = React.useState<FormField[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [preview, setPreview] = React.useState<Record<string, string>>({});
  const [historyOpen, setHistoryOpen] = React.useState(false);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [publishOpen, setPublishOpen] = React.useState(false);
  const [deleteOpen, setDeleteOpen] = React.useState(false);
  const [dragIndex, setDragIndex] = React.useState<number | null>(null);

  // `keep` holds on to the fields being edited, e.g. after copying an old version in.
  const load = React.useCallback(
    (keep?: FormField[]) => {
      const f = getOnboardingForm(formId) ?? null;
      setForm(f);
      setUsedBy(listIdentityTypes().filter((t) => t.formId === formId));
      if (!f) return;
      const base = (draftVersion(f) ?? activeVersion(f))?.fields ?? [];
      const next = keep ?? structuredClone(base);
      setFields(next);
      setSelectedId((id) => (id && next.some((x) => x.id === id) ? id : (next[0]?.id ?? null)));
    },
    [formId],
  );
  React.useEffect(() => load(), [load]);

  useSetBreadcrumbs([
    { label: 'System Settings', href: '/iga/configurations' },
    { label: 'Onboarding Forms', href: FORMS_HREF },
    { label: form?.name ?? 'Form' },
  ]);

  if (!allowed) return <SettingsDenied />;
  if (form === undefined) return <DetailShellSkeleton />;
  if (form === null) return <DetailNotFound title="Form Not Found" backHref={FORMS_HREF} backLabel="Back to Onboarding Forms" />;

  const live = activeVersion(form);
  const draft = draftVersion(form);
  const base = draft ?? live;
  const dirty = !same(fields, base?.fields ?? []);
  const nextNumber = draft?.number ?? nextVersionNumber(form);
  const problem = fields.map(fieldProblem).find(Boolean) ?? null;
  const selected = fields.find((f) => f.id === selectedId) ?? null;
  const selectedIndex = fields.findIndex((f) => f.id === selectedId);

  const publishBlock = problem ?? (!draft && !dirty ? 'Change a field to publish a new version.' : null);
  const saveBlock = !dirty ? 'No changes to save.' : null;
  const typeNames = usedBy.map((t) => t.name).join(', ');

  const patchField = (id: string, p: Partial<FormField>) => setFields((fs) => fs.map((f) => (f.id === id ? { ...f, ...p } : f)));
  const move = (from: number, to: number) =>
    setFields((fs) => {
      if (to < 0 || to >= fs.length || from === to) return fs;
      const next = [...fs];
      const [x] = next.splice(from, 1);
      next.splice(to, 0, x);
      return next;
    });
  const addField = () => {
    const f = newField();
    setFields((fs) => [...fs, f]);
    setSelectedId(f.id);
  };
  const removeField = (id: string) => {
    const i = fields.findIndex((f) => f.id === id);
    const next = fields.filter((f) => f.id !== id);
    setFields(next);
    setSelectedId(next[Math.min(i, next.length - 1)]?.id ?? null);
  };

  const saveDraft = () => {
    saveFormDraft(form.id, fields.map((f) => ({ ...f, label: f.label.trim() })));
    toast.success(`Draft v${nextNumber} saved.`);
    load();
  };
  const publish = () => {
    saveFormDraft(form.id, fields.map((f) => ({ ...f, label: f.label.trim() })));
    publishFormDraft(form.id);
    setPublishOpen(false);
    toast.success(`Version ${nextNumber} published.`);
    load();
  };
  const duplicate = () => {
    const copy = createOnboardingForm({ name: `${form.name} Copy`, description: form.description, copyFromId: form.id });
    toast.success('Form copied as a draft.');
    router.push(formHref(copy.id));
  };

  const gated = (block: string | null, button: React.ReactElement) => (block ? <Tooltip title={block}>{button}</Tooltip> : button);

  const actions = (
    <>
      <Button variant="secondary" startIcon={<HistoryOutlined />} onClick={() => setHistoryOpen(true)}>
        Version History
      </Button>
      {gated(
        saveBlock,
        <Button variant="secondary" disabled={Boolean(saveBlock)} onClick={saveDraft}>
          Save Draft
        </Button>,
      )}
      {gated(
        publishBlock,
        <Button startIcon={<PublishOutlined />} disabled={Boolean(publishBlock)} onClick={() => setPublishOpen(true)}>
          Publish v{nextNumber}
        </Button>,
      )}
      <Menu
        items={[
          { label: 'Edit Details', icon: <EditOutlined sx={{ fontSize: 18 }} />, onClick: () => setDetailsOpen(true) },
          { label: 'Duplicate Form', icon: <ContentCopyOutlined sx={{ fontSize: 18 }} />, onClick: duplicate },
          {
            label: 'Delete',
            icon: <DeleteOutline sx={{ fontSize: 18 }} />,
            danger: true,
            disabled: usedBy.length > 0,
            onClick: () => setDeleteOpen(true),
          },
        ]}
      />
    </>
  );

  const notice = !live ? (
    <InfoBanner
      tone="warning"
      title="Not Published Yet"
      description="No identity type can use this form until its first version is published."
    />
  ) : draft || dirty ? (
    <InfoBanner
      description={`You are editing v${nextNumber}. Requesters keep getting v${live.number} until you publish it.`}
    />
  ) : null;

  return (
    <>
      <DetailShell
        avatar={<Avatar name={form.name} size="md" kind="entity" />}
        title={form.name}
        chips={
          <span className="flex items-center gap-1.5">
            {live ? <VersionChip version={live} /> : null}
            {draft ? <VersionChip version={draft} /> : null}
            {dirty ? <StatusChip intent="info" dot={false} label="Unsaved Changes" /> : null}
          </span>
        }
        description={`${form.description ? `${form.description} ` : ''}${usedBy.length ? `Used by ${typeNames}.` : 'Not used by any identity type.'}`}
        actions={actions}
        notice={notice}
      >
        <div className="grid items-start gap-5 lg:grid-cols-[260px_minmax(0,1fr)_minmax(0,1fr)]">
          {/* ---- fields ---- */}
          <Card title="Fields" icon={<ListAlt />} padding="sm">
            <p className="mb-2 text-caption-strong uppercase tracking-wide text-text-tertiary">Always Asked</p>
            <ul className="flex flex-col gap-1.5">
              {ALWAYS_ASKED.map((label) => (
                <li key={label} className="flex items-center gap-2 rounded-md bg-subtle px-3 py-2 text-body-sm text-text-secondary">
                  <LockOutlined sx={{ fontSize: 16 }} className="text-icon-subtle" />
                  {label}
                </li>
              ))}
            </ul>
            <p className="mb-2 mt-5 text-caption-strong uppercase tracking-wide text-text-tertiary">This Form ({fields.length})</p>
            {fields.length ? (
              <ul className="flex flex-col gap-1.5">
                {fields.map((f, i) => {
                  const bad = fieldProblem(f);
                  const on = f.id === selectedId;
                  return (
                    <li
                      key={f.id}
                      draggable
                      onDragStart={() => setDragIndex(i)}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragIndex !== null) move(dragIndex, i);
                        setDragIndex(null);
                      }}
                      onDragEnd={() => setDragIndex(null)}
                      className={`flex items-center gap-1.5 rounded-md border bg-surface pr-2 transition-colors ${
                        on ? 'border-brand bg-brand-subtle' : 'border-border hover:bg-surface-hover'
                      } ${dragIndex === i ? 'opacity-50' : ''}`}
                    >
                      <span className="cursor-grab pl-1.5 text-icon-subtle" aria-hidden>
                        <DragIndicator sx={{ fontSize: 18 }} />
                      </span>
                      <button
                        type="button"
                        onClick={() => setSelectedId(f.id)}
                        aria-pressed={on}
                        className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2 text-left focus-visible:outline-none"
                      >
                        <span className="min-w-0">
                          <span className="block truncate text-body-sm-medium text-text-primary">{f.label.trim() || 'Untitled Field'}</span>
                          <span className="block text-caption text-text-secondary">{fieldTypeLabel(f.type)}</span>
                        </span>
                        <span className="flex shrink-0 items-center gap-1.5">
                          {bad ? <StatusChip intent="danger" dot={false} label="Incomplete" /> : null}
                          {f.required ? <StatusChip intent="caution" dot={false} label="Required" /> : null}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="text-caption text-text-secondary">No fields yet. Requests ask only what is always asked.</p>
            )}
            <div className="mt-3">
              <Button variant="secondary" size="sm" startIcon={<AddOutlined />} onClick={addField} fullWidth>
                Add Field
              </Button>
            </div>
          </Card>

          {/* ---- field settings ---- */}
          <Card title={selected ? `Field Settings: ${selected.label.trim() || 'Untitled Field'}` : 'Field Settings'} icon={<SettingsIcon />} padding="md">
            {selected ? (
              <div className="flex flex-col gap-4">
                <Input
                  label="Label"
                  required
                  placeholder="Enter a label e.g. PO Number"
                  value={selected.label}
                  error={!selected.label.trim() ? 'Enter a label.' : undefined}
                  onChange={(e) => patchField(selected.id, { label: e.target.value })}
                />
                <Select
                  label="Field Type"
                  options={FORM_FIELD_TYPES}
                  value={selected.type}
                  onChange={(v) => patchField(selected.id, { type: v as FormFieldType, options: v === 'dropdown' ? (selected.options ?? []) : undefined })}
                  fullWidth
                />
                {selected.type === 'dropdown' ? (
                  <Input
                    label="Options"
                    required
                    multiline
                    minRows={3}
                    placeholder={'Enter one option per line e.g.\nPune\nRemote'}
                    helperText="One option per line, in the order requesters see them."
                    value={(selected.options ?? []).join('\n')}
                    error={fieldProblem(selected) && selected.label.trim() ? 'Add at least one option.' : undefined}
                    onChange={(e) => patchField(selected.id, { options: e.target.value.split('\n') })}
                  />
                ) : selected.type !== 'date' ? (
                  <Input
                    label="Example"
                    placeholder="Enter an example e.g. PO-48213"
                    helperText="Shown inside the empty field."
                    value={selected.placeholder ?? ''}
                    onChange={(e) => patchField(selected.id, { placeholder: e.target.value })}
                  />
                ) : null}
                <Input
                  label="Help Text"
                  placeholder="Enter a hint e.g. Ask the staffing agency for it"
                  helperText="Shown under the field."
                  value={selected.helpText ?? ''}
                  onChange={(e) => patchField(selected.id, { helpText: e.target.value })}
                />
                <Checkbox
                  label="Required"
                  checked={selected.required}
                  onChange={(on) => patchField(selected.id, { required: on })}
                />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle pt-4">
                  <span className="flex items-center gap-4">
                    <TextAction
                      size="caption"
                      icon={<ArrowUpwardOutlined sx={{ fontSize: 14 }} />}
                      onClick={() => move(selectedIndex, selectedIndex - 1)}
                      ariaLabel={`Move ${selected.label} up`}
                    >
                      Move Up
                    </TextAction>
                    <TextAction
                      size="caption"
                      icon={<ArrowDownwardOutlined sx={{ fontSize: 14 }} />}
                      onClick={() => move(selectedIndex, selectedIndex + 1)}
                      ariaLabel={`Move ${selected.label} down`}
                    >
                      Move Down
                    </TextAction>
                  </span>
                  <Button variant="tertiary" size="sm" startIcon={<DeleteOutline />} onClick={() => removeField(selected.id)}>
                    Remove Field
                  </Button>
                </div>
                <p className="text-caption text-text-secondary">
                  Removing or changing a field never changes a submitted request. It keeps the answers given on the version it was filled in against.
                </p>
              </div>
            ) : (
              <EmptyState
                size="sm"
                icon={<TuneOutlined />}
                title="No Field Selected"
                description="Select a field on the left to change it, or add one."
                action={
                  <Button variant="secondary" size="sm" startIcon={<AddOutlined />} onClick={addField}>
                    Add Field
                  </Button>
                }
              />
            )}
          </Card>

          {/* ---- preview ---- */}
          <Card title="Preview" subtitle="What requesters see" icon={<Visibility />} padding="md">
            <p className="mb-4 rounded-md bg-subtle px-3 py-2 text-caption text-text-secondary">
              Asked first on every request: {ALWAYS_ASKED.join(', ')}.
            </p>
            {fields.length ? (
              <div className="flex flex-col gap-4">
                {fields.map((f) => (
                  <FormFieldInput key={f.id} field={f} value={preview[f.id] ?? ''} onChange={(v) => setPreview((p) => ({ ...p, [f.id]: v }))} />
                ))}
              </div>
            ) : (
              <p className="text-caption text-text-secondary">Fields you add appear here.</p>
            )}
          </Card>
        </div>
      </DetailShell>

      <Dialog
        open={publishOpen}
        onClose={() => setPublishOpen(false)}
        title={`Publish Version ${nextNumber}?`}
        confirmLabel={`Publish v${nextNumber}`}
        onConfirm={publish}
      >
        {usedBy.length
          ? `New requests for ${typeNames} use v${nextNumber}. Submitted requests keep the version they were filled in against.`
          : `v${nextNumber} becomes the active version. No identity type uses this form yet.`}
      </Dialog>

      <Dialog
        open={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        tone="danger"
        title={`Delete ${form.name}?`}
        confirmLabel="Delete"
        onConfirm={() => {
          deleteOnboardingForm(form.id);
          toast.success(`“${form.name}” form deleted.`);
          router.push(FORMS_HREF);
        }}
      >
        Submitted requests keep the answers given on this form. Its versions are deleted.
      </Dialog>

      <FormDetailsDrawer open={detailsOpen} formId={form.id} onClose={() => setDetailsOpen(false)} onSaved={() => load(fields)} />

      <FormVersionsDrawer
        open={historyOpen}
        form={form}
        onClose={() => setHistoryOpen(false)}
        onChanged={() => load(dirty ? fields : undefined)}
        onCopyToDraft={(version) => {
          setFields(structuredClone(version.fields));
          setSelectedId(version.fields[0]?.id ?? null);
          setHistoryOpen(false);
          toast.info(`The fields of v${version.number} are in the editor. Save or publish to keep them.`);
        }}
      />
    </>
  );
}
