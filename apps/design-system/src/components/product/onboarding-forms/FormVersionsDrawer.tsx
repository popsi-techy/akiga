'use client';

import * as React from 'react';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import { Button, Dialog, Drawer, Menu, StatusChip, useToast } from '@ds/components';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import { formatDateTime } from '@/lib/datetime';
import { deleteFormVersion, reactivateFormVersion, type FormVersion, type OnboardingForm, questionFields } from '@/data/onboarding-forms';

/** When a version last changed state: activated, or for a draft its last save. */
const versionAt = (v: FormVersion) => (v.status === 'draft' ? v.updatedAt : (v.activatedAt ?? v.createdAt));

/**
 * The form builder's Versions drawer, with the workflow builder's version cards: the active
 * version on top and every other one below. Each card's menu copies it into the editor,
 * activates it or deletes it.
 */
export function FormVersionsDrawer({
  open,
  form,
  onClose,
  onCopy,
  onChanged,
}: {
  open: boolean;
  form: OnboardingForm;
  onClose: () => void;
  onCopy: (v: FormVersion) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [confirm, setConfirm] = React.useState<{ kind: 'activate' | 'delete'; version: FormVersion } | null>(null);
  const active = form.versions.find((v) => v.status === 'active');
  const others = form.versions.filter((v) => v !== active);
  const drafts = others.filter((v) => v.status === 'draft').length;

  const run = () => {
    if (!confirm) return;
    const { kind, version } = confirm;
    if (kind === 'activate') {
      reactivateFormVersion(form.id, version.id);
      toast.success(`Version ${version.number} is now active.`);
    } else {
      deleteFormVersion(form.id, version.id);
      toast.success(`Version ${version.number} deleted.`);
    }
    setConfirm(null);
    onChanged();
  };

  const card = (v: FormVersion, emphasized = false) => (
    <VersionCard
      key={v.id}
      version={v}
      emphasized={emphasized}
      items={[
        { label: 'Copy to Editor', icon: <ContentCopyOutlined sx={{ fontSize: 18 }} />, onClick: () => onCopy(v), divider: v.status !== 'active' },
        ...(v.status === 'inactive' ? [{ label: 'Activate', onClick: () => setConfirm({ kind: 'activate', version: v }) }] : []),
        ...(v.status !== 'active'
          ? [{ label: 'Delete', icon: <DeleteOutlineOutlined sx={{ fontSize: 18 }} />, danger: true, onClick: () => setConfirm({ kind: 'delete', version: v }) }]
          : []),
      ]}
    />
  );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<HistoryOutlined sx={{ fontSize: 22 }} />}
      title="Versions"
      subtitle={`${form.name}: requesters only get the active version.`}
      width={440}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
        <section>
          <h3 className="mb-2 text-overline uppercase text-text-tertiary">Active Version</h3>
          {active ? (
            card(active, true)
          ) : (
            <div className="rounded-lg bg-subtle px-3 py-4 text-center">
              <p className="text-caption text-text-secondary">No active version yet.</p>
            </div>
          )}
        </section>
        {others.length > 0 && (
          <section>
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h3 className="text-overline uppercase text-text-tertiary">Other Versions</h3>
              <span className="text-caption tabular-nums text-text-tertiary">
                {drafts} draft{drafts === 1 ? '' : 's'}
              </span>
            </div>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {others.map((v) => (
                <li key={v.id}>{card(v)}</li>
              ))}
            </ul>
          </section>
        )}

      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        tone={confirm?.kind === 'delete' ? 'danger' : 'default'}
        title={confirm?.kind === 'activate' ? `Activate Version ${confirm.version.number}?` : `Delete Version ${confirm?.version.number ?? ''}?`}
        confirmLabel={confirm?.kind === 'activate' ? 'Activate' : 'Delete'}
        cancelLabel={confirm?.kind === 'delete' ? 'Keep' : undefined}
        onConfirm={run}
      >
        {confirm?.kind === 'activate'
          ? `New requests use Version ${confirm.version.number} as it was${active ? `, instead of Version ${active.number}` : ''}. Submitted requests keep the version they were filled in against.`
          : 'This cannot be undone. Submitted requests keep their answers.'}
      </Dialog>
    </Drawer>
  );
}

function VersionCard({
  version,
  emphasized,
  items,
}: {
  version: FormVersion;
  emphasized: boolean;
  items: React.ComponentProps<typeof Menu>['items'];
}) {
  return (
    <article
      className={['rounded-lg px-3 py-3', emphasized ? 'bg-[var(--ds-color-status-info-subtle)]' : 'bg-subtle'].join(' ')}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-body-sm-strong text-text-primary">Version {version.number}</h4>
            {version.status === 'active' && <StatusChip intent="success" label="Active" />}
            {version.status === 'draft' && <StatusChip intent="warning" label="Draft" />}
          </div>
          <div className="mt-1.5 flex items-center gap-1.5 text-caption text-text-secondary">
            <AccessTimeOutlined sx={{ fontSize: 14 }} className="shrink-0 text-icon" aria-hidden />
            <time dateTime={versionAt(version)}>{formatDateTime(versionAt(version))}</time>
            <span aria-hidden className="mx-0.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle" />
            <span>
              {questionFields(version.fields).length} {questionFields(version.fields).length === 1 ? 'field' : 'fields'}
            </span>
          </div>
        </div>
        <Menu ariaLabel={`Actions for Version ${version.number}`} items={items} />
      </div>
    </article>
  );
}
