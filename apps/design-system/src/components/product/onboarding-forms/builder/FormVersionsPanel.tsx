'use client';

import * as React from 'react';
import AccessTimeOutlined from '@mui/icons-material/AccessTimeOutlined';
import ContentCopyOutlined from '@mui/icons-material/ContentCopyOutlined';
import DeleteOutlineOutlined from '@mui/icons-material/DeleteOutlineOutlined';
import CloseOutlined from '@mui/icons-material/CloseOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Dialog, Input, Menu, StatusChip, Tooltip, useToast } from '@ds/components';
import { formatDateTime } from '@/lib/datetime';
import { activateTypeForm, getIdentityType } from '@/data/external-onboarding';
import { formActivation } from '../labels';
import { deleteFormVersion, type FormVersion, type OnboardingForm, questionFields } from '@/data/onboarding-forms';

/** When a version last changed state: activated, or for a draft its last save. */
const versionAt = (v: FormVersion) => (v.status === 'draft' ? v.updatedAt : (v.activatedAt ?? v.createdAt));

/**
 * The form builder's versions, in the field library's place as in the workflow builder: the active
 * version on top and every other one below. Picking one draws it on the canvas, read-only; its
 * menu copies it into the editor, activates it or deletes it.
 */
export function FormVersionsPanel({
  form,
  selectedId,
  onSelect,
  onClose,
  onCopy,
  onChanged,
}: {
  form: OnboardingForm;
  /** The version on the canvas. */
  selectedId: string | null;
  onSelect: (id: string) => void;
  onClose: () => void;
  onCopy: (v: FormVersion) => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [confirm, setConfirm] = React.useState<{ kind: 'activate' | 'delete'; version: FormVersion } | null>(null);
  const active = form.versions.find((v) => v.status === 'active');
  const [query, setQuery] = React.useState('');
  const q = query.trim().toLowerCase();
  const shown = form.versions.filter((v) => `version ${v.number}`.includes(q));
  const shownActive = shown.find((v) => v === active);
  const others = shown.filter((v) => v !== active);
  const drafts = others.filter((v) => v.status === 'draft').length;

  const type = getIdentityType(form.typeId);
  const activation = type && confirm?.kind === 'activate' ? formActivation(type, confirm.version.number, active?.number) : null;
  const run = () => {
    if (!confirm) return;
    const { kind, version } = confirm;
    if (kind === 'activate') {
      const said = activation?.done;
      activateTypeForm(form.typeId, version.id);
      if (said) toast.success(said);
    } else {
      deleteFormVersion(form.typeId, version.id);
      toast.success(`Version ${version.number} deleted.`);
    }
    setConfirm(null);
    onChanged();
  };

  const card = (v: FormVersion) => (
    <VersionCard
      key={v.id}
      version={v}
      selected={v.id === selectedId}
      onSelect={() => onSelect(v.id)}
      items={[
        { label: 'Copy to Editor', icon: <ContentCopyOutlined sx={{ fontSize: 18 }} />, onClick: () => onCopy(v), divider: v.status !== 'active' },
        ...(v.status === 'inactive' ? [{ label: 'Activate', onClick: () => setConfirm({ kind: 'activate', version: v }) }] : []),
        ...(v.status !== 'active' && !v.system
          ? [{ label: 'Delete', icon: <DeleteOutlineOutlined sx={{ fontSize: 18 }} />, danger: true, onClick: () => setConfirm({ kind: 'delete', version: v }) }]
          : []),
      ]}
    />
  );

  return (
    <aside aria-label="Versions" className="flex w-[340px] shrink-0 flex-col border-r border-border bg-surface">
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-4 py-3">
        <h2 className="text-body-sm-strong text-text-primary">Versions</h2>
        <Tooltip title="Close Versions">
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Versions"
            className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon hover:bg-surface-hover"
          >
            <CloseOutlined sx={{ fontSize: 18 }} />
          </button>
        </Tooltip>
      </div>
      <div className="px-4 pt-3">
        <Input
          size="sm"
          placeholder="Search versions e.g. Version 2"
          aria-label="Search Versions"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          startAdornment={<SearchOutlined sx={{ fontSize: 16 }} />}
        />
      </div>
      <div className="ds-scroll flex min-h-0 flex-1 flex-col gap-5 overflow-y-auto px-4 py-4">
        {q && !shown.length ? (
          <p className="text-caption text-text-secondary">No version matches “{query.trim()}”.</p>
        ) : null}
        {!q || shownActive ? (
          <section>
            <h3 className="mb-2 text-overline uppercase text-text-tertiary">Active Version</h3>
            {shownActive ? (
              card(shownActive)
            ) : (
              <div className="rounded-lg bg-subtle px-3 py-4 text-center">
                <p className="text-caption text-text-secondary">No active version yet.</p>
              </div>
            )}
          </section>
        ) : null}
        {others.length > 0 && (
          <section>
            <div className="mb-2.5 flex items-baseline justify-between gap-2">
              <h3 className="text-overline uppercase text-text-tertiary">Other Versions</h3>
              {drafts > 0 ? (
                <span className="text-caption tabular-nums text-text-tertiary">
                  {drafts} draft{drafts === 1 ? '' : 's'}
                </span>
              ) : null}
            </div>
            <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
              {others.map((v) => (
                <li key={v.id}>{card(v)}</li>
              ))}
            </ul>
          </section>
        )}
      </div>

      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        tone={confirm?.kind === 'delete' ? 'danger' : 'default'}
        title={activation ? activation.title : `Delete Version ${confirm?.version.number ?? ''}?`}
        confirmLabel={confirm?.kind === 'activate' ? 'Activate' : 'Delete'}
        cancelLabel={confirm?.kind === 'delete' ? 'Keep' : undefined}
        onConfirm={run}
      >
        {activation
          ? activation.body
          : 'This cannot be undone. Submitted requests keep their answers.'}
      </Dialog>
    </aside>
  );
}

function VersionCard({
  version,
  selected,
  onSelect,
  items,
}: {
  version: FormVersion;
  selected: boolean;
  onSelect: () => void;
  items: React.ComponentProps<typeof Menu>['items'];
}) {
  return (
    <article
      className={`relative rounded-lg px-3 py-3 transition-colors ${selected ? 'bg-[var(--ds-color-status-info-subtle)] ring-1 ring-[var(--ds-color-status-info-border)]' : 'bg-subtle hover:bg-sunken'}`}
    >
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h4 className="text-body-sm-strong text-text-primary">
              {/* Stretched over the card, so all of it picks the version and the menu stays its own button. */}
              <button
                type="button"
                aria-pressed={selected}
                onClick={onSelect}
                className="border-0 bg-transparent p-0 text-body-sm-strong text-text-primary outline-none after:absolute after:inset-0 after:rounded-lg focus-visible:after:ring-2 focus-visible:after:ring-brand-subtle"
              >
                Version {version.number}
              </button>
            </h4>
            {version.status === 'active' && <StatusChip intent="success" label="Active" />}
            {version.status === 'draft' && <StatusChip intent="warning" label="Draft" />}
          </div>
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5 whitespace-nowrap text-caption text-text-secondary">
            <AccessTimeOutlined sx={{ fontSize: 14 }} className="shrink-0 text-icon" aria-hidden />
            <time dateTime={versionAt(version)}>{formatDateTime(versionAt(version))}</time>
            <span aria-hidden className="mx-0.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle" />
            <span>
              {questionFields(version.fields).length} {questionFields(version.fields).length === 1 ? 'field' : 'fields'}
            </span>
            {version.system && (
              <>
                <span aria-hidden className="mx-0.5 h-1 w-1 shrink-0 rounded-full bg-icon-subtle" />
                <span>System</span>
              </>
            )}
          </div>
        </div>
        <span className="relative">
          <Menu ariaLabel={`Actions for Version ${version.number}`} items={items} />
        </span>
      </div>
    </article>
  );
}
