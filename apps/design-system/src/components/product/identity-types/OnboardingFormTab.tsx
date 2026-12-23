'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import DynamicFormOutlined from '@mui/icons-material/DynamicFormOutlined';
import CheckCircleOutlined from '@mui/icons-material/CheckCircleOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import {
  Accordion,
  Button,
  CanvasExpandButton,
  Card,
  Dialog,
  EmptyState,
  IconTile,
  InfoBanner,
  Menu,
  StatusChip,
  useToast,
  type MenuActionItem,
  type StatusIntent,
} from '@ds/components';
import { FormPreviewModal } from '@/components/product/onboarding-forms/FormPreviewModal';
import { FormReadOnlyCanvas } from '@/components/product/onboarding-forms/builder/FormReadOnlyCanvas';
import { chooseFormHref, formActivation, formEditHref } from '@/components/product/onboarding-forms/labels';
import { activateTypeForm, onboardingFormOf, type IdentityType } from '@/data/external-onboarding';
import {
  activeVersion,
  deleteFormVersion,
  deleteOnboardingForm,
  draftVersion,
  fieldProblem,
  type FormVersion,
  type FormVersionStatus,
} from '@/data/onboarding-forms';
import { formatDateTime } from '@/lib/datetime';

const STATUS: Record<FormVersionStatus, { label: string; intent: StatusIntent }> = {
  active: { label: 'Active', intent: 'success' },
  draft: { label: 'Draft', intent: 'warning' },
  inactive: { label: 'Inactive', intent: 'neutral' },
};
const versionName = (v: FormVersion) => `Version ${v.number}`;
const statusChip = (v: FormVersion) => <StatusChip intent={STATUS[v.status].intent} label={STATUS[v.status].label} />;
const typeOf = (v: FormVersion) => ({ label: 'Type', value: v.system ? 'System' : 'Custom' });

/**
 * An identity type's onboarding form, laid out like a workflow's page: the version its requests use
 * on top, drawn in full, and every other version folded away below. Version 1 is the System form;
 * editing any version makes a new one. Until a version is active the draft takes its place, with its
 * own Activate; before a form is chosen the tab only offers to choose one.
 */
export function OnboardingFormTab({ type, onChanged }: { type: IdentityType; onChanged: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [form, setForm] = React.useState(() => onboardingFormOf(type));
  const [viewing, setViewing] = React.useState<FormVersion | null>(null);
  const [confirm, setConfirm] = React.useState<{ kind: 'activate' | 'delete' | 'replace-draft' | 'discard'; version: FormVersion } | null>(null);
  const [othersOpen, setOthersOpen] = React.useState(false);
  const othersRef = React.useRef<HTMLDivElement>(null);
  // The list opens below the fold, so bring it into view.
  React.useEffect(() => {
    if (othersOpen) othersRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [othersOpen]);

  if (!form) {
    return (
      <div className="flex-1 [&>div]:h-full">
        <EmptyState
          size="md"
          icon={<DynamicFormOutlined />}
          title="No Onboarding Form"
          description={`Requesters fill it in to onboard someone as ${type.name}. Start from a prebuilt form or a blank one.`}
          action={<Button onClick={() => router.push(chooseFormHref(type.id))}>Select Form</Button>}
        />
      </div>
    );
  }

  const live = activeVersion(form);
  const draft = draftVersion(form);
  // Nothing active yet: the draft is what there is to look at.
  const top = live ?? draft ?? form.versions[0];
  const others = form.versions.filter((v) => v !== top);
  const inactive = others.filter((v) => v.status === 'inactive').length;

  /** The builder opens on the draft, or on the active version when there is none. */
  const edit = () => router.push(formEditHref(type.id));
  /** An old version's fields as a new version. There is one draft at a time, so say when it is replaced. */
  const editAsNew = (v: FormVersion) => (draft ? setConfirm({ kind: 'replace-draft', version: v }) : router.push(formEditHref(type.id, v.id)));
  const activate = (v: FormVersion) => {
    const problem = v.fields.map(fieldProblem).find(Boolean);
    if (problem) toast.error(problem);
    else setConfirm({ kind: 'activate', version: v });
  };

  const run = () => {
    if (!confirm) return;
    const { kind, version } = confirm;
    setConfirm(null);
    if (kind === 'replace-draft') {
      router.push(formEditHref(type.id, version.id));
      return;
    }
    if (kind === 'activate') activateTypeForm(type.id, version.id);
    else if (kind === 'discard') deleteOnboardingForm(type.id);
    else deleteFormVersion(type.id, version.id);
    toast.success(
      kind === 'activate' ? formActivation(type, version.number).done : kind === 'discard' ? 'Onboarding form discarded.' : `${versionName(version)} deleted.`,
    );
    setViewing(null);
    setForm(onboardingFormOf(type));
    onChanged();
  };

  const icon = { fontSize: 18 };
  const menuItems = (v: FormVersion): MenuActionItem[] => [
    v.status === 'draft'
      ? { label: 'Edit', icon: <EditOutlined sx={icon} />, onClick: edit, divider: true }
      : { label: 'Edit as New', icon: <ContentCopyOutlined sx={icon} />, onClick: () => editAsNew(v), divider: !v.system },
    // The System version stays, so there is always one to go back to.
    ...(v.system ? [] : [{ label: 'Delete', icon: <DeleteOutline sx={icon} />, danger: true, onClick: () => setConfirm({ kind: 'delete', version: v }) }]),
  ];

  const facts = [
    typeOf(top),
    ...(live ? [{ label: 'Activated On', value: formatDateTime(live.activatedAt ?? live.createdAt) }] : []),
    ...(live?.system ? [] : [{ label: 'Last Updated', value: formatDateTime(top.updatedAt) }]),
  ];

  return (
    <div className="flex flex-1 flex-col gap-4">
      {!type.onboarding && (
        <InfoBanner
          title="External Onboarding Is Disabled"
          description="Nobody can fill in this form until you enable external onboarding on the Overview tab."
        />
      )}
      {live && draft && (
        <InfoBanner title={`${versionName(draft)} Is a Draft`} description={`Requests use ${versionName(live)} until you activate it. Edit the form to continue it.`} />
      )}

      {/* What requesters get: the version, then the form itself. It takes the height left over, so the
          other versions' header stays in view below. */}
      <Card padding="md" className="flex shrink-0 grow flex-col [&>div]:flex [&>div]:flex-1 [&>div]:flex-col">
        <header className="flex items-center gap-3">
          <IconTile icon={<DynamicFormOutlined />} tone="brand" size="lg" />
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-h5 text-text-primary">{versionName(top)}</h2>
              {statusChip(top)}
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
          <Button variant={live && type.status !== 'draft' ? 'primary' : 'secondary'} startIcon={<EditOutlined />} onClick={edit}>
            Edit Form
          </Button>
          {!live && (
            <>
              <Button startIcon={<CheckCircleOutlined />} onClick={() => activate(top)}>
                Activate
              </Button>
              <Menu
                ariaLabel="More actions for the onboarding form"
                items={[
                  { label: 'Select Another Form', icon: <SwapHorizOutlined sx={icon} />, onClick: () => router.push(chooseFormHref(type.id)), divider: true },
                  { label: 'Discard', icon: <DeleteOutline sx={icon} />, danger: true, onClick: () => setConfirm({ kind: 'discard', version: top }) },
                ]}
              />
            </>
          )}
        </header>
        {/* Inset on its canvas, like a workflow's flow on its page. */}
        <div className="relative mt-4 min-h-[200px] flex-1 overflow-hidden rounded-md border border-border-subtle">
          <div className="absolute inset-0">
            <FormReadOnlyCanvas key={top.id} fields={top.fields} typeNames={[type.name]} />
          </div>
          {/* Where a workflow's flow preview has it. */}
          <div className="absolute bottom-4 left-4 z-raised">
            <CanvasExpandButton label="Expand Preview" onClick={() => setViewing(top)} />
          </div>
        </div>
      </Card>

      {/* Only the header's height counts in the layout: opened, the list flows on below and the form
          above keeps its size. The bottom padding is the page's own, for when it scrolls. */}
      {others.length > 0 && (
        <div className="h-[62px] shrink-0">
          <div ref={othersRef} className="pb-5">
            <Accordion
              icon={<HistoryOutlined />}
              title="Other Versions"
              count={others.length}
              open={othersOpen}
              onOpenChange={setOthersOpen}
              description={live ? `Drafts and versions used before. Activating one replaces ${versionName(live)}.` : 'Activate one of these to use it instead.'}
              summary={
                <>
                  {live && draft && <StatusChip intent="warning" label="1 Draft" />}
                  {inactive > 0 && <StatusChip intent="neutral" label={`${inactive} Inactive`} />}
                </>
              }
              padding="none"
            >
              <ul className="space-y-2 bg-subtle p-3">
                {others.map((v) => (
                  <li key={v.id} className="flex items-center gap-4 rounded-md border border-border-subtle bg-surface px-4 py-3">
                    <div className="flex min-w-0 flex-1 items-center gap-2">
                      <span className="text-body-sm-medium text-text-primary">{versionName(v)}</span>
                      {statusChip(v)}
                    </div>
                    <dl className="hidden shrink-0 items-center gap-6 text-caption lg:flex">
                      {[typeOf(v), { label: 'Last Updated', value: formatDateTime(v.updatedAt) }].map((f) => (
                        <div key={f.label} className="flex gap-1">
                          <dt className="text-text-secondary">{f.label}</dt>
                          <dd className="text-text-primary">{f.value}</dd>
                        </div>
                      ))}
                    </dl>
                    <div className="flex shrink-0 items-center gap-1">
                      <Button variant="tertiary" size="sm" startIcon={<VisibilityOutlined />} onClick={() => setViewing(v)}>
                        Preview
                      </Button>
                      <Button variant="secondary" size="sm" onClick={() => activate(v)}>
                        Activate
                      </Button>
                      <Menu ariaLabel={`More actions for ${versionName(v)}`} items={menuItems(v)} />
                    </div>
                  </li>
                ))}
              </ul>
            </Accordion>
          </div>
        </div>
      )}

      <FormPreviewModal
        form={viewing && { id: viewing.id, name: versionName(viewing), description: `Last Updated ${formatDateTime(viewing.updatedAt)}`, fields: viewing.fields }}
        chip={viewing && statusChip(viewing)}
        typeName={type.name}
        onClose={() => setViewing(null)}
        footer={
          viewing && (
            <>
              <Button variant="secondary" onClick={() => (viewing.status === 'inactive' ? editAsNew(viewing) : edit())}>
                {viewing.status === 'inactive' ? 'Edit as New' : 'Edit Form'}
              </Button>
              {viewing.status !== 'active' && <Button onClick={() => activate(viewing)}>Activate {versionName(viewing)}</Button>}
            </>
          )
        }
      />

      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        tone={confirm?.kind === 'delete' || confirm?.kind === 'discard' ? 'danger' : 'default'}
        title={
          confirm?.kind === 'replace-draft'
            ? 'Replace the Draft?'
            : confirm?.kind === 'discard'
            ? 'Discard the Onboarding Form?'
            : confirm?.kind === 'activate'
            ? formActivation(type, confirm.version.number).title
            : `Delete ${confirm ? versionName(confirm.version) : ''}?`
        }
        confirmLabel={confirm?.kind === 'delete' ? 'Delete' : confirm?.kind === 'discard' ? 'Discard' : confirm?.kind === 'replace-draft' ? 'Continue' : 'Activate'}
        cancelLabel={confirm?.kind === 'delete' || confirm?.kind === 'discard' ? 'Keep' : undefined}
        onConfirm={run}
      >
        {confirm?.kind === 'activate' && formActivation(type, confirm.version.number, live?.number).body}
        {confirm?.kind === 'discard' && 'Its fields are deleted. You can select a form again.'}
        {confirm?.kind === 'delete' && 'Submitted requests keep their answers. This cannot be undone.'}
        {confirm?.kind === 'replace-draft' &&
          draft &&
          `${versionName(draft)} is still a draft. The builder opens with the fields of ${versionName(confirm.version)}, and saving replaces what the draft has now.`}
      </Dialog>
    </div>
  );
}
