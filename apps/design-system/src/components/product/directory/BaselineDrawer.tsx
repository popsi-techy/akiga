'use client';

import * as React from 'react';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import Sync from '@mui/icons-material/Sync';
import { Button, DataTable, Drawer, EmptyState, Input, SelectionPanel, SettingsRow, Switch, useToast, type Column } from '@ds/components';
import { RiskScoreChip } from './RiskScoreChip';
import { EntityAvatar } from './EntityAvatar';
import { saveBaseline, type AccessBaseline } from '@/data/baselines';
import type { EntitlementRow } from '@/data/directory';

/**
 * Create or edit a baseline.
 *
 * Two panes: the catalog to choose from, and what you have chosen. The right
 * rail exists because the choice is the deliverable here — a baseline is only
 * its contents, and scrolling a checkbox list to recall what you ticked is how
 * one gets left out.
 */
export function BaselineDrawer({
  open,
  applicationId,
  entitlements,
  existing,
  onClose,
  onSaved,
  onSync,
}: {
  open: boolean;
  applicationId: string;
  /** The application's entitlements — the only things a baseline can contain. */
  entitlements: EntitlementRow[];
  existing: AccessBaseline | null;
  onClose: () => void;
  onSaved: () => void;
  /** Leave this drawer and open the application's Sync tab. */
  onSync: () => void;
}) {
  const toast = useToast();
  const [name, setName] = React.useState('');
  const [isDefault, setIsDefault] = React.useState(false);
  const [picked, setPicked] = React.useState<Set<string>>(new Set());
  const [search, setSearch] = React.useState('');
  const [touched, setTouched] = React.useState(false);

  React.useEffect(() => {
    if (!open) return;
    setName(existing?.name ?? '');
    setIsDefault(existing?.isDefault ?? false);
    setPicked(new Set(existing?.entitlementIds ?? []));
    setSearch('');
    setTouched(false);
  }, [open, existing]);

  const q = search.trim().toLowerCase();
  const filtered = q ? entitlements.filter((e) => e.name.toLowerCase().includes(q)) : entitlements;

  const toggle = (id: string) =>
    setPicked((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const valid = name.trim() !== '' && picked.size > 0;
  // Nothing to choose from at all. A search box over an empty list is a dead control, so the
  // drawer drops the form, table and selection and shows the one action that fills it.
  const noCatalogue = entitlements.length === 0;

  const save = () => {
    setTouched(true);
    if (!valid) return;
    saveBaseline({
      id: existing?.id,
      applicationId,
      name: name.trim(),
      entitlementIds: [...picked],
      isDefault,
    });
    toast.success(existing ? 'Baseline updated.' : `“${name.trim()}” created.`);
    onSaved();
  };

  const columns: Column<EntitlementRow>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      value: (r) => r.name,
      render: (r) => (
        <div className="flex items-center gap-3">
          <EntityAvatar kind="entitlement" name={r.name} />
          <div className="min-w-0">
            <div className="truncate text-body-sm-strong text-text-primary">{r.name}</div>
            <div className="truncate text-caption text-text-secondary">{r.description}</div>
          </div>
        </div>
      ),
    },
    {
      id: 'risk',
      header: 'Risk Score',
      sortable: true,
      width: 130,
      value: (r) => r.risk,
      render: (r) => <RiskScoreChip score={r.risk} />,
    },
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<ShieldOutlined sx={{ fontSize: 22 }} />}
      title={existing ? 'Edit Baseline' : 'Create Baseline'}
      subtitle="The access this application is expected to grant."
      width={980}
      disablePadding
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {!noCatalogue && (
            <Button onClick={save} disabled={!valid}>
              {existing ? 'Save Baseline' : `Create baseline (${picked.size})`}
            </Button>
          )}
        </>
      }
    >
      {noCatalogue ? (
        <EmptyState
          size="md"
          icon={<ShieldOutlined />}
          title="No Entitlements"
          description="This application exposes no entitlements yet, so there is nothing to baseline."
          action={
            <Button
              size="sm"
              startIcon={<Sync sx={{ fontSize: 18 }} />}
              onClick={() => {
                onClose();
                onSync();
              }}
            >
              Sync Now
            </Button>
          }
        />
      ) : (
      <div className="flex h-full min-h-0">
        <div className="flex min-w-0 flex-1 flex-col gap-4 px-6 py-5">
            <Input
              label="Baseline Name"
              required
              hint="Used in drift reports, so name it after the population it describes — “Standard access”, “Finance approvers”."
              placeholder="Enter a baseline name e.g. Standard access"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={touched && !name.trim() ? 'Name the baseline.' : undefined}
            />
            <SettingsRow
              surface="subtle"
              title="Set as Default"
              description="The fallback for this application. Only one default at a time."
            >
              <Switch
                checked={isDefault}
                onChange={(e) => setIsDefault(e.target.checked)}
                inputProps={{ 'aria-label': 'Set as default baseline' }}
              />
            </SettingsRow>

          {/* Toolbar → table is 12px (visual-language §8.1); the drawer's other rows keep gap-4. */}
          <div className="flex min-h-0 flex-1 flex-col gap-3">
          <Input
            placeholder="Search by name e.g. Sales User"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />

          <div className="min-h-0 flex-1">
            <DataTable<EntitlementRow>
              layout="auto"
              columns={columns}
              rows={filtered}
              fillHeight
              selectable
              // Controlled: a search filters the rows, and the picks made before
              // it must survive that — the table only ever shows a subset.
              selectedIds={[...picked]}
              onSelectionChange={(ids) => setPicked(new Set(ids))}
              emptyTitle="No Matches"
              emptyMessage="No entitlement matches your search."
            />
          </div>
          </div>

          {touched && picked.size === 0 && (
            <p className="text-body-sm text-danger">Choose at least one entitlement.</p>
          )}
        </div>

        <div className="w-[280px] shrink-0 border-l border-border px-6 py-5">
          <SelectionPanel
            title="Selected"
            items={entitlements
              .filter((e) => picked.has(e.id))
              .map((e) => ({ id: e.id, label: e.name, sublabel: e.applicationName }))}
            onRemove={(id) => toggle(id)}
            onClearAll={() => setPicked(new Set())}
            countLabel={(n) => `${n} ${n === 1 ? 'entitlement' : 'entitlements'}`}
            emptyTitle="Nothing Selected"
            emptyMessage="Tick the entitlements this application is expected to grant."
          />
        </div>
      </div>
      )}
    </Drawer>
  );
}
