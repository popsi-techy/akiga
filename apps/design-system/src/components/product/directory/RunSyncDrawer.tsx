'use client';

import * as React from 'react';
import Sync from '@mui/icons-material/Sync';
import {
  Button,
  Card,
  Checkbox,
  DataTable,
  Drawer,
  FormSection,
  InfoBanner,
  InfoRow,
  InfoRowGroup,
  Input,
  RadioCardGroup,
  SettingsRow,
  Switch,
  Tooltip,
  useToast,
  type Column,
} from '@ds/components';
import { objectTypeStats, objectTypesFor, type ObjectTypeId } from '@/data/reconciliation';
import { Delta } from './SyncDelta';
import { APP_CORRELATION_ENABLED } from '@/data/application-setup';
import {
  commitSync,
  previewSync,
  resourceSyncable,
  type ResourcePreview,
  type SyncPreview,
} from '@/data/sync-preview';

type Step = 'options' | 'running' | 'preview';

/**
 * Run a sync — what to read, how much of it, and whether to look before importing.
 *
 * Preview is on by default and cannot be turned off for a first sync: the first time IGA
 * reads an application is when a wrong records path or a correlation rule that matches
 * nobody shows up, and that should be read on a screen, not discovered in the Directory.
 * A first sync also starts scoped to the first 100 records, so the first live import is a
 * sample rather than the whole user base.
 */
export function RunSyncDrawer({
  open,
  applicationId,
  applicationName,
  firstSync,
  onClose,
  onCommitted,
}: {
  open: boolean;
  applicationId: string;
  applicationName: string;
  /** No sync has run yet. */
  firstSync: boolean;
  onClose: () => void;
  onCommitted: () => void;
}) {
  const toast = useToast();
  const [step, setStep] = React.useState<Step>('options');
  const [selected, setSelected] = React.useState<Set<ObjectTypeId>>(new Set());
  const [scope, setScope] = React.useState<'all' | 'limit'>('all');
  const [limit, setLimit] = React.useState('100');
  const [previewFirst, setPreviewFirst] = React.useState(true);
  const [preview, setPreview] = React.useState<SyncPreview | null>(null);
  const timer = React.useRef<number>();
  React.useEffect(() => () => window.clearTimeout(timer.current), []);

  const types = open ? objectTypesFor(applicationId) : [];
  const syncable = (id: ObjectTypeId) => resourceSyncable(applicationId, id);

  React.useEffect(() => {
    if (!open) return;
    setStep('options');
    setPreview(null);
    setSelected(new Set(objectTypesFor(applicationId).filter((t) => resourceSyncable(applicationId, t.id).ok).map((t) => t.id)));
    setScope(firstSync ? 'limit' : 'all');
    setLimit('100');
    setPreviewFirst(true);
  }, [open, applicationId, firstSync]);

  const limitNumber = Number.parseInt(limit, 10);
  const limitValid = scope === 'all' || (Number.isFinite(limitNumber) && limitNumber > 0);
  const canRun = selected.size > 0 && limitValid;

  const commit = (p: SyncPreview) => {
    commitSync(applicationId, p);
    const added = p.resources.reduce((n, r) => n + r.added, 0);
    const removed = p.resources.reduce((n, r) => n + r.removed, 0);
    toast.success(
      `Sync finished. ${added.toLocaleString()} added, ${removed.toLocaleString()} removed across ${p.resources.length} ${
        p.resources.length === 1 ? 'resource' : 'resources'
      }.`,
    );
    onCommitted();
    onClose();
  };

  const run = () => {
    if (!canRun) return;
    setStep('running');
    timer.current = window.setTimeout(() => {
      const stats = objectTypeStats(applicationId);
      const p = previewSync(
        applicationId,
        types
          .filter((t) => selected.has(t.id))
          .map((def) => ({ def, current: stats.find((s) => s.type.id === def.id)?.total ?? 0 })),
        { limit: scope === 'limit' ? limitNumber : null },
      );
      if (previewFirst) {
        setPreview(p);
        setStep('preview');
      } else {
        commit(p);
      }
    }, 1400);
  };

  const toggle = (id: ObjectTypeId, on: boolean) =>
    setSelected((s) => {
      const next = new Set(s);
      if (on) next.add(id);
      else next.delete(id);
      return next;
    });

  const footer =
    step === 'preview' && preview ? (
      <>
        <Button variant="secondary" onClick={() => setStep('options')}>
          Back
        </Button>
        <Button
          variant="secondary"
          onClick={() => {
            toast.info('Preview discarded. Nothing was imported.');
            onClose();
          }}
        >
          Discard
        </Button>
        <Button onClick={() => commit(preview)}>Import Changes</Button>
      </>
    ) : (
      <>
        <Button variant="secondary" onClick={onClose}>
          Cancel
        </Button>
        <Button onClick={run} disabled={!canRun} loading={step === 'running'}>
          {previewFirst ? 'Run Preview' : 'Sync Now'}
        </Button>
      </>
    );

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<Sync sx={{ fontSize: 22 }} />}
      title={step === 'preview' ? 'Sync Preview' : 'Sync Now'}
      subtitle={
        step === 'preview'
          ? `What this sync would change in IGA. Nothing has been imported from ${applicationName} yet.`
          : `Read ${applicationName} now and bring IGA up to date.`
      }
      width={640}
      footer={footer}
    >
      {step === 'preview' && preview ? (
        <PreviewBody preview={preview} />
      ) : (
        <div className="space-y-6">
          <FormSection title="Application Resources">
            <div className="space-y-2">
              {types.map((t) => {
                const s = syncable(t.id);
                const box = (
                  <Checkbox
                    checked={selected.has(t.id)}
                    disabled={!s.ok}
                    onChange={(v) => toggle(t.id, v)}
                    label={t.label}
                  />
                );
                return (
                  <div key={t.id} className="flex items-center justify-between gap-3">
                    {s.ok ? box : <Tooltip title={s.reason}><span className="inline-flex">{box}</span></Tooltip>}
                    {!s.ok && <span className="text-caption text-text-tertiary">{s.reason}</span>}
                  </div>
                );
              })}
            </div>
          </FormSection>

          <FormSection title="Scope" divided>
            <RadioCardGroup
              appearance="outlined"
              value={scope}
              onChange={(v) => setScope(v as 'all' | 'limit')}
              options={[
                { value: 'all', label: 'All Records', description: 'Reads everything, and removes what the application no longer holds.' },
                {
                  value: 'limit',
                  label: 'First Records Only',
                  description: 'A sample to check the import before reading the rest. Nothing is removed.',
                },
              ]}
            />
            {scope === 'limit' && (
              <div className="max-w-[200px]">
                <Input
                  label="Records per Resource"
                  type="number"
                  value={limit}
                  onChange={(e) => setLimit(e.target.value)}
                  error={limitValid ? undefined : 'Enter a number above 0.'}
                />
              </div>
            )}
          </FormSection>

          <FormSection title="Review" divided>
            <SettingsRow
              surface="subtle"
              title="Preview Before Importing"
              description={
                firstSync
                  ? 'Always on for the first sync of an application.'
                  : 'Shows what would change, and imports only when you confirm.'
              }
            >
              <Switch
                checked={previewFirst}
                disabled={firstSync}
                onChange={(e) => setPreviewFirst(e.target.checked)}
                inputProps={{ 'aria-label': 'Preview before importing' }}
              />
            </SettingsRow>
          </FormSection>
        </div>
      )}
    </Drawer>
  );
}

function PreviewBody({ preview }: { preview: SyncPreview }) {
  const removed = preview.resources.filter((r) => r.removed > 0);
  const columns: Column<ResourcePreview & { id: string }>[] = [
    { id: 'label', header: 'Application Resource', render: (r) => <span className="text-body-sm-medium text-text-primary">{r.label}</span> },
    {
      id: 'read',
      header: 'Read',
      align: 'right',
      width: 110,
      render: (r) => (
        <span className="tabular-nums text-text-secondary">
          {r.read.toLocaleString()}
          {r.read < r.inApplication ? ` of ${r.inApplication.toLocaleString()}` : ''}
        </span>
      ),
    },
    // The same changes chip as the sync history: IGA's total after the run, + new, − removed.
    {
      id: 'modifications',
      header: 'Modifications',
      width: 170,
      render: (r) => <Delta total={r.totalAfter} added={r.added} removed={r.removed} />,
    },
    { id: 'updated', header: 'Updated', align: 'right', width: 90, render: (r) => <span className="tabular-nums text-text-primary">{r.updated.toLocaleString()}</span> },
  ];
  return (
    <div className="space-y-5">
      {preview.scope.limit != null && (
        <InfoBanner
          tone="info"
          title="Scoped Run"
          description={`Reads the first ${preview.scope.limit.toLocaleString()} records of each resource. Nothing is removed, because the rest has not been read.`}
        />
      )}
      {removed.length > 0 && (
        <InfoBanner
          tone="warning"
          title="Access Would Be Revoked"
          description={`${removed
            .map((r) => `${r.removed} ${r.removed === 1 ? r.noun : `${r.noun}s`}`)
            .join(' and ')} no longer exist in the application and would be removed from IGA, with the access they carry.`}
        />
      )}
      <DataTable<ResourcePreview & { id: string }>
        layout="fixed"
        columns={columns}
        rows={preview.resources.map((r) => ({ ...r, id: r.type }))}
        paginated={false}
      />
      {/* Parked with correlation itself — see APP_CORRELATION_ENABLED. */}
      {APP_CORRELATION_ENABLED && preview.correlation && (
        <section>
          <h3 className="mb-3 text-h5 text-text-primary">Correlation</h3>
          {/* The Correlation tab's own buckets, in its order — the same three names everywhere. */}
          <Card padding="none">
            <InfoRowGroup>
              <InfoRow label="Linked" value={preview.correlation.linked.toLocaleString()} />
              <InfoRow label="Needs Review" value={preview.correlation.needsReview.toLocaleString()} />
              <InfoRow label="No Match" value={preview.correlation.noMatch.toLocaleString()} />
            </InfoRowGroup>
          </Card>
          <p className="mt-2 text-caption text-text-secondary">
            {preview.correlation.ruled
              ? 'Accounts that need review or have no match wait in Correlation after import, to link or mark as orphan.'
              : 'No correlation rule is set, so imported accounts are not linked to identities. Add a rule in Correlation, then run it.'}
          </p>
        </section>
      )}
    </div>
  );
}
