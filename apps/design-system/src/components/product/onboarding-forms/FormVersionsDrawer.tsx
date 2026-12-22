'use client';

import * as React from 'react';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import { Button, Card, Dialog, Drawer, TextAction, useToast } from '@ds/components';
import {
  deleteFormVersion,
  reactivateFormVersion,
  type FormVersion,
  type OnboardingForm,
} from '@/data/onboarding-forms';
import { formatFormDate, VersionChip } from './labels';

/**
 * Every version of a form, newest first. An Inactive version can be made Active again as it was,
 * or have its fields copied into the editor to change from there. A Draft can be discarded.
 */
export function FormVersionsDrawer({
  open,
  form,
  onClose,
  onChanged,
  onCopyToDraft,
}: {
  open: boolean;
  form: OnboardingForm;
  onClose: () => void;
  onChanged: () => void;
  onCopyToDraft: (version: FormVersion) => void;
}) {
  const toast = useToast();
  const [confirm, setConfirm] = React.useState<{ kind: 'activate' | 'delete'; version: FormVersion } | null>(null);

  const run = () => {
    if (!confirm) return;
    const { kind, version } = confirm;
    if (kind === 'activate') {
      reactivateFormVersion(form.id, version.id);
      toast.success(`Version ${version.number} is active again.`);
    } else {
      deleteFormVersion(form.id, version.id);
      toast.success(version.status === 'draft' ? `Draft v${version.number} discarded.` : `Version ${version.number} deleted.`);
    }
    setConfirm(null);
    onChanged();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<HistoryOutlined sx={{ fontSize: 22 }} />}
      title="Version History"
      subtitle={`${form.name}: only the active version reaches requesters.`}
      width={520}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <ul className="flex flex-col gap-3">
        {form.versions.map((v) => (
          <li key={v.id}>
            <Card padding="none">
            <div className="flex items-start justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <VersionChip version={v} />
                <p className="mt-1.5 text-caption text-text-secondary">
                  {v.status === 'draft' ? 'Saved' : 'Published'} {formatFormDate(v.status === 'draft' ? v.updatedAt : (v.activatedAt ?? v.createdAt))} by {v.author}
                </p>
              </div>
              <span className="flex shrink-0 items-center gap-3">
                {v.status !== 'draft' ? (
                  <TextAction size="caption" onClick={() => onCopyToDraft(v)}>
                    Copy to Editor
                  </TextAction>
                ) : null}
                {v.status === 'inactive' ? (
                  <TextAction size="caption" onClick={() => setConfirm({ kind: 'activate', version: v })}>
                    Make Active
                  </TextAction>
                ) : null}
                {v.status !== 'active' ? (
                  <TextAction size="caption" onClick={() => setConfirm({ kind: 'delete', version: v })}>
                    {v.status === 'draft' ? 'Discard' : 'Delete'}
                  </TextAction>
                ) : null}
              </span>
            </div>
            <div className="border-t border-border-subtle px-4 py-2.5">
              <p className="text-caption text-text-secondary">
                {v.fields.length ? `${v.fields.length} ${v.fields.length === 1 ? 'field' : 'fields'}: ${v.fields.map((f) => f.label).join(', ')}` : 'No fields beyond what is always asked.'}
              </p>
            </div>
            </Card>
          </li>
        ))}
      </ul>

      <Dialog
        open={confirm !== null}
        onClose={() => setConfirm(null)}
        tone={confirm?.kind === 'delete' ? 'danger' : 'default'}
        title={
          confirm?.kind === 'activate'
            ? `Make Version ${confirm.version.number} Active?`
            : confirm?.version.status === 'draft'
              ? `Discard Draft v${confirm.version.number}?`
              : `Delete Version ${confirm?.version.number ?? ''}?`
        }
        confirmLabel={confirm?.kind === 'activate' ? 'Make Active' : confirm?.version.status === 'draft' ? 'Discard' : 'Delete'}
        onConfirm={run}
      >
        {confirm?.kind === 'activate'
          ? 'New requests use this version as it was. Submitted requests keep the version they were filled in against.'
          : 'This cannot be undone. Submitted requests keep their answers.'}
      </Dialog>
    </Drawer>
  );
}
