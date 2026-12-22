'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import DynamicFormOutlined from '@mui/icons-material/DynamicFormOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import {
  Accordion,
  Avatar,
  Button,
  Card,
  Dialog,
  IconTile,
  InfoBanner,
  Menu,
  Modal,
  StatusChip,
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
  deleteFormVersion,
  deleteOnboardingForm,
  draftVersion,
  getOnboardingForm,
  publishFormDraft,
  reactivateFormVersion,
  type FormField,
  type FormVersion,
  questionFields,
  type OnboardingForm,
} from '@/data/onboarding-forms';
import { FormDetailsDrawer } from './FormDetailsDrawer';
import { fieldSpan, FormFieldInput } from './FormFieldInput';
import { FORMS_HREF, formEditHref, formHref, formatFormDate, VersionChip } from './labels';

const versionName = (v: Pick<FormVersion, 'number'>) => `Version ${v.number}`;

/** What requesters see on one version: the always-asked note, then its own fields. */
function FormPreview({ fields }: { fields: FormField[] }) {
  const [values, setValues] = React.useState<Record<string, string>>({});
  return (
    <div className="flex flex-col gap-4">
      <p className="rounded-md bg-subtle px-3 py-2 text-caption text-text-secondary">
        Asked first on every request: {ALWAYS_ASKED.join(', ')}.
      </p>
      {fields.length ? (
        <div className="grid grid-cols-2 gap-4">
          {fields.map((f) => (
            <div key={f.id} className={fieldSpan(f) || 'col-span-2 md:col-span-1'}>
              <FormFieldInput field={f} value={values[f.id] ?? ''} onChange={(v) => setValues((p) => ({ ...p, [f.id]: v }))} />
            </div>
          ))}
        </div>
      ) : (
        <p className="text-caption text-text-secondary">No fields beyond what is always asked.</p>
      )}
    </div>
  );
}

/**
 * An onboarding form, read: the version requesters get, in full, and every other version folded
 * away below it, like a workflow's versions. Edit opens the builder on a version.
 */
export function FormOverview({ formId }: { formId: string }) {
  const allowed = useAdminSettings();
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = React.useState<OnboardingForm | null | undefined>(undefined);
  const [usedBy, setUsedBy] = React.useState<IdentityType[]>([]);
  const [viewing, setViewing] = React.useState<FormVersion | null>(null);
  const [activating, setActivating] = React.useState<FormVersion | null>(null);
  const [deleting, setDeleting] = React.useState<FormVersion | null>(null);
  const [detailsOpen, setDetailsOpen] = React.useState(false);
  const [deleteFormOpen, setDeleteFormOpen] = React.useState(false);

  const load = React.useCallback(() => {
    setForm(getOnboardingForm(formId) ?? null);
    setUsedBy(listIdentityTypes().filter((t) => t.formId === formId));
  }, [formId]);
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
  // On top: the version requesters get; with none, the newest, so the page still shows a form.
  const top = live ?? form.versions[0];
  const others = form.versions.filter((v) => v !== top);
  const drafts = others.filter((v) => v.status === 'draft').length;
  const inactive = others.length - drafts;
  const typeNames = usedBy.map((t) => t.name).join(', ');

  // The draft opens as it is; any other version is copied into the draft to change from there.
  const edit = (v: FormVersion) => router.push(v.status === 'draft' ? formEditHref(form.id) : formEditHref(form.id, v.id));

  const confirmActivate = () => {
    if (!activating) return;
    if (activating.status === 'draft') publishFormDraft(form.id);
    else reactivateFormVersion(form.id, activating.id);
    toast.success(`${versionName(activating)} is now active.`);
    setActivating(null);
    setViewing(null);
    load();
  };
  const confirmDelete = () => {
    if (!deleting) return;
    deleteFormVersion(form.id, deleting.id);
    toast.success(deleting.status === 'draft' ? `Draft ${versionName(deleting)} discarded.` : `${versionName(deleting)} deleted.`);
    setDeleting(null);
    setViewing(null);
    load();
  };
  const duplicate = () => {
    const copy = createOnboardingForm({ name: `${form.name} Copy`, description: form.description, fields: structuredClone(top?.fields ?? []) });
    toast.success('Form copied as a draft.');
    router.push(formHref(copy.id));
  };

  const facts = top
    ? [
        { label: 'Activated On', value: top.activatedAt ? formatFormDate(top.activatedAt) : 'Never' },
        { label: 'Created On', value: formatFormDate(top.createdAt) },
        { label: 'Last Updated', value: formatFormDate(top.updatedAt) },
        { label: 'Fields', value: String(questionFields(top.fields).length) },
      ]
    : [];

  const deleteItem = {
    label: 'Delete',
    icon: <DeleteOutline sx={{ fontSize: 18 }} />,
    danger: true,
    disabled: usedBy.length > 0,
    onClick: () => setDeleteFormOpen(true),
  };

  return (
    <>
      <DetailShell
        avatar={<Avatar name={form.name} size="md" kind="entity" />}
        title={form.name}
        chips={live ? <VersionChip version={live} /> : <StatusChip intent="warning" label="Not Active" />}
        description={`${form.description ? `${form.description} ` : ''}${usedBy.length ? `Used by ${typeNames}.` : 'Not used by any identity type.'}`}
        actions={
          <>
            <Button variant="secondary" startIcon={<EditOutlined />} onClick={() => setDetailsOpen(true)}>
              Basic Details
            </Button>
            <Menu
              items={[
                { label: 'Duplicate Form', icon: <ContentCopyOutlined sx={{ fontSize: 18 }} />, onClick: duplicate, divider: true },
                deleteItem,
              ]}
            />
          </>
        }
        notice={
          !live ? (
            <InfoBanner
              tone="warning"
              title="Not Active Yet"
              description="No identity type can use this form until a version is active."
            />
          ) : null
        }
      >
        <div className="flex flex-col gap-4 pb-5">
          {/* The version requesters get: what it is and when it went live, then the form itself. */}
          <Card padding="md">
            {top ? (
              <>
                <header className="flex items-center gap-3">
                  <IconTile icon={<DynamicFormOutlined />} tone="brand" size="lg" />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-h5 text-text-primary">{versionName(top)}</h2>
                      <VersionChip version={top} statusOnly />
                    </div>
                    <dl className="mt-0.5 flex flex-wrap items-center gap-y-1 text-body-sm">
                      {facts.map((f, i) => (
                        <React.Fragment key={f.label}>
                          {i > 0 && <span aria-hidden className="mx-2.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle" />}
                          <div className="flex gap-1 whitespace-nowrap">
                            <dt className="text-text-tertiary">{f.label}</dt>
                            <dd className="text-text-primary">{f.value}</dd>
                          </div>
                        </React.Fragment>
                      ))}
                    </dl>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {top.status === 'active' ? (
                      <Button startIcon={<EditOutlined />} onClick={() => edit(top)}>
                        Edit
                      </Button>
                    ) : (
                      <>
                        <Button variant="secondary" startIcon={<EditOutlined />} onClick={() => edit(top)}>
                          Edit
                        </Button>
                        <Button onClick={() => setActivating(top)}>Activate</Button>
                      </>
                    )}
                  </div>
                </header>
                {top.status === 'active' && draft ? (
                  <div className="mt-4">
                    <InfoBanner
                      title={`Draft ${versionName(draft)} in Progress`}
                      description={`Requesters keep getting ${versionName(top)} until the draft is activated. Find it under Other Versions.`}
                    />
                  </div>
                ) : null}
                <div className="mt-4 border-t border-border-subtle pt-4">
                  <FormPreview key={top.id} fields={top.fields} />
                </div>
              </>
            ) : (
              <p className="py-6 text-center text-body-sm text-text-secondary">This form has no versions yet.</p>
            )}
          </Card>

          {/* Every other version, folded away: history a reader opens when they need it. */}
          {others.length > 0 && (
            <Accordion
              icon={<HistoryOutlined />}
              title="Other Versions"
              count={others.length}
              description={
                live
                  ? `Drafts and versions used before. Activating one replaces ${versionName(live)}.`
                  : 'Drafts and versions used before.'
              }
              summary={
                <>
                  {drafts > 0 && <StatusChip intent="warning" label={`${drafts} ${drafts === 1 ? 'Draft' : 'Drafts'}`} />}
                  {inactive > 0 && <StatusChip intent="neutral" label={`${inactive} Inactive`} />}
                </>
              }
              padding="none"
            >
              <ul className="space-y-2 bg-subtle p-3">
                {others.map((v) => (
                  <li key={v.id}>
                    <Card padding="none">
                      <div className="flex items-center gap-4 px-4 py-3">
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                          <span className="text-body-sm-medium text-text-primary">{versionName(v)}</span>
                          <VersionChip version={v} statusOnly />
                        </div>
                        <dl className="hidden shrink-0 items-center gap-6 text-caption md:flex">
                          <div className="flex gap-1">
                            <dt className="text-text-secondary">Fields</dt>
                            <dd className="text-text-primary">{questionFields(v.fields).length}</dd>
                          </div>
                          <div className="flex gap-1">
                            <dt className="text-text-secondary">Created On</dt>
                            <dd className="text-text-primary">{formatFormDate(v.createdAt)}</dd>
                          </div>
                          <div className="flex gap-1">
                            <dt className="text-text-secondary">Last Updated</dt>
                            <dd className="text-text-primary">{formatFormDate(v.updatedAt)}</dd>
                          </div>
                        </dl>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button variant="tertiary" size="sm" startIcon={<VisibilityOutlined />} onClick={() => setViewing(v)}>
                            Preview
                          </Button>
                          <Button variant="secondary" size="sm" onClick={() => setActivating(v)}>
                            Activate
                          </Button>
                          <Menu
                            ariaLabel={`More actions for ${versionName(v)}`}
                            items={[
                              {
                                label: v.status === 'draft' ? 'Edit' : 'Copy to Editor',
                                icon: v.status === 'draft' ? <EditOutlined sx={{ fontSize: 18 }} /> : <ContentCopyOutlined sx={{ fontSize: 18 }} />,
                                onClick: () => edit(v),
                                divider: true,
                              },
                              {
                                label: v.status === 'draft' ? 'Discard' : 'Delete',
                                icon: <DeleteOutline sx={{ fontSize: 18 }} />,
                                danger: true,
                                onClick: () => setDeleting(v),
                              },
                            ]}
                          />
                        </div>
                      </div>
                    </Card>
                  </li>
                ))}
              </ul>
            </Accordion>
          )}
        </div>
      </DetailShell>

      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={
          viewing ? (
            <span className="flex items-center gap-2">
              {versionName(viewing)}
              <VersionChip version={viewing} statusOnly />
            </span>
          ) : (
            ''
          )
        }
        subtitle={viewing ? `Last Updated ${formatFormDate(viewing.updatedAt)}` : undefined}
        icon={<DynamicFormOutlined sx={{ fontSize: 22 }} />}
        width={720}
        footer={
          viewing && (
            <>
              <Button variant="secondary" onClick={() => setViewing(null)}>
                Close
              </Button>
              <Button variant="secondary" startIcon={<EditOutlined />} onClick={() => edit(viewing)}>
                {viewing.status === 'draft' ? 'Edit' : 'Copy to Editor'}
              </Button>
              {viewing.status !== 'active' ? (
                <Button onClick={() => setActivating(viewing)}>Activate {versionName(viewing)}</Button>
              ) : null}
            </>
          )
        }
      >
        {viewing && <FormPreview key={viewing.id} fields={viewing.fields} />}
      </Modal>

      <Dialog
        open={Boolean(activating)}
        onClose={() => setActivating(null)}
        title={`Activate ${activating ? versionName(activating) : 'This Version'}?`}
        confirmLabel="Activate"
        onConfirm={confirmActivate}
      >
        {usedBy.length
          ? `New requests for ${typeNames} use ${activating ? versionName(activating) : 'it'}${live && activating !== live ? ` instead of ${versionName(live)}, which becomes inactive` : ''}. Submitted requests keep the version they were filled in against.`
          : `${activating ? versionName(activating) : 'It'} becomes the active version. No identity type uses this form yet.`}
      </Dialog>

      <Dialog
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        tone="danger"
        title={deleting?.status === 'draft' ? `Discard Draft ${versionName(deleting)}?` : `Delete ${deleting ? versionName(deleting) : 'This Version'}?`}
        confirmLabel={deleting?.status === 'draft' ? 'Discard' : 'Delete'}
        onConfirm={confirmDelete}
      >
        The active version is not affected. Submitted requests keep their answers. This cannot be undone.
      </Dialog>

      <Dialog
        open={deleteFormOpen}
        onClose={() => setDeleteFormOpen(false)}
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

      <FormDetailsDrawer open={detailsOpen} formId={form.id} onClose={() => setDetailsOpen(false)} onSaved={load} />
    </>
  );
}
