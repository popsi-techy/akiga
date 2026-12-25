'use client';

import * as React from 'react';
import { APPLICATION_LIFECYCLE_CHIP } from '@/components/product/directory/application-labels';
import AddIcon from '@mui/icons-material/Add';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import EditOutlined from '@mui/icons-material/EditOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Button, CellActions, DataTable, EmptyState, InfoBanner, Input, Menu, StatusChip, TableSelectDrawer, useToast, type Column } from '@ds/components';
import { EntityAvatar } from '@/components/product/directory/EntityAvatar';
import { ApplicationTip } from '@/components/product/directory/ApplicationTip';
import { appTypeOf } from '@/components/product/directory/appResources';
import type { ApplicationRow } from '@/data/directory';
import type { AppPolicy } from '@/data/policy-store';
import type { PolicyKind } from './policyKind';
import { PolicyUsageDialog } from './PolicyUsageDialog';

const mark = (id: string, name: string) => <EntityAvatar kind="application" name={name} appType={appTypeOf(id)} />;

/** The applications a policy covers. On a default policy the list is worked out, so it is read-only. */
export function PolicyApplicationsTab<T extends AppPolicy>({
  kind,
  policy,
  onChange,
}: {
  kind: PolicyKind<T>;
  policy: T;
  onChange: (p: T) => void;
}) {
  const toast = useToast();
  const [pickerOpen, setPickerOpen] = React.useState(false);
  const [search, setSearch] = React.useState('');
  const [picked, setPicked] = React.useState<string[]>([]);
  /** The applications whose uses are being set: new ones, or ones already listed. */
  const [usage, setUsage] = React.useState<{ ids: string[]; adding: boolean } | null>(null);
  const uses = kind.uses;
  const apps = kind.applications();
  const covered = new Set(kind.coveredIds(policy));
  const rows = apps.filter((a) => covered.has(a.id));
  const q = search.trim().toLowerCase();
  const shown = q ? rows.filter((a) => a.name.toLowerCase().includes(q) || a.appType.toLowerCase().includes(q)) : rows;

  const nameOf = (id: string) => apps.find((a) => a.id === id)?.name ?? id;
  const refresh = () => {
    const next = kind.store.get(policy.id);
    if (next) onChange(next);
  };

  const removeAll = (ids: string[]) => {
    ids.forEach((id) => kind.store.removeApplication(policy.id, id));
    refresh();
    setSearch('');
    setPicked([]);
    // With several uses, one may still follow another policy, so only the removal is certain.
    if (uses) toast.success(ids.length === 1 ? `${nameOf(ids[0])} removed from this policy.` : `${ids.length} applications removed from this policy.`);
    else toast.success(ids.length === 1 ? `${nameOf(ids[0])} now ${kind.fallback.singular}.` : `${ids.length} applications now ${kind.fallback.plural}.`);
  };

  const saveUsage = (change: Record<string, boolean>, removing: boolean) => {
    if (!usage || !uses) return;
    const { ids, adding } = usage;
    if (removing) return removeAll(ids);
    uses.set(policy.id, ids, change);
    refresh();
    setPicked([]);
    if (adding) toast.success(ids.length === 1 ? '1 application added.' : `${ids.length} applications added.`);
    else toast.success(ids.length === 1 ? `Usage updated for ${nameOf(ids[0])}.` : `Usage updated for ${ids.length} applications.`);
  };

  const columns: Column<ApplicationRow>[] = [
    {
      id: 'name',
      header: 'Application',
      sortable: true,
      value: (a) => a.name,
      render: (a) => (
        <div className="flex min-w-0 items-center gap-3">
          {mark(a.id, a.name)}
          <span className="min-w-0 truncate text-body-sm-strong text-text-primary">{a.name}</span>
          <ApplicationTip app={a} />
        </div>
      ),
    },
    {
      id: 'type',
      header: 'Type',
      sortable: true,
      // Applies To takes its share, so the name keeps room on a narrow window.
      width: uses ? 120 : '30%',
      value: (a) => a.appType,
      render: (a) => <span className="text-text-secondary">{a.appType}</span>,
    },
    {
      id: 'status',
      header: 'Status',
      sortable: true,
      width: 130,
      value: (a) => APPLICATION_LIFECYCLE_CHIP[a.lifecycle].label,
      render: (a) => {
        const chip = APPLICATION_LIFECYCLE_CHIP[a.lifecycle];
        return <StatusChip intent={chip.intent} label={chip.label} />;
      },
    },
  ];
  if (uses) {
    const labels = (id: string) =>
      uses.options.filter((o) => uses.of(policy, id).includes(o.id)).map((o) => o.short);
    columns.push({
      id: 'appliesTo',
      header: 'Applies To',
      width: 230,
      value: (a) => labels(a.id).join(', '),
      // The Default Policy is what is left, so its uses are changed on each application instead.
      render: (a) => (
        <CellActions
          actions={
            policy.isDefault
              ? []
              : [
                  {
                    label: 'Edit Usage',
                    ariaLabel: `Edit usage for ${a.name}`,
                    icon: <EditOutlined sx={{ fontSize: 16 }} />,
                    onClick: () => setUsage({ ids: [a.id], adding: false }),
                  },
                ]
          }
        >
          <div className="flex flex-wrap gap-1.5">
            {labels(a.id).map((use) => (
              <StatusChip key={use} intent="neutral" dot={false} label={use} />
            ))}
          </div>
        </CellActions>
      ),
    });
  }
  if (!policy.isDefault) {
    columns.push({
      id: 'actions',
      header: 'Actions',
      align: 'right',
      width: 90,
      render: (a) => (
        <Menu
          items={[
            {
              label: 'Remove Application',
              icon: <DeleteOutline sx={{ fontSize: 18 }} />,
              danger: true,
              onClick: () => removeAll([a.id]),
            },
          ]}
        />
      ),
    });
  }

  const add = (
    <Button startIcon={<AddIcon />} onClick={() => setPickerOpen(true)}>
      Add Applications
    </Button>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {policy.isDefault ? (
        <div className="mb-4 shrink-0">
          <InfoBanner
            description={`Applications without custom settings or an active ${kind.name.toLowerCase()} are listed here automatically.${
              uses ? " To change what one follows it for, choose another policy on the application's Policies tab." : ''
            }`}
          />
        </div>
      ) : null}
      {/* Nothing to search, and the empty state carries the Add button. */}
      {rows.length > 0 ? (
        <div className="mb-3 flex shrink-0 flex-wrap items-center justify-between gap-3">
          <div className="w-[400px] max-w-full">
            <Input
              size="sm"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search applications e.g. Salesforce"
              aria-label="Search applications"
              startAdornment={<SearchOutlined sx={{ fontSize: 18 }} className="text-icon-subtle" />}
            />
          </div>
          {policy.isDefault ? null : add}
        </div>
      ) : null}
      {rows.length === 0 ? (
        // Nothing to list yet: no table, just what to do next.
        <div className="flex flex-1 items-center justify-center py-16">
          <EmptyState
            icon={<AppsOutlined />}
            title="No Applications Yet"
            description={
              policy.isDefault
                ? 'Every application has custom settings or a policy of its own.'
                : `Add the applications that follow this policy. Until then, they keep following the Default ${kind.name}.`
            }
            action={policy.isDefault ? undefined : add}
          />
        </div>
      ) : (
      <div className="min-h-0 flex-1">
        <DataTable<ApplicationRow>
          columns={columns}
          rows={shown}
          fillHeight
          selectable={!policy.isDefault}
          selectedIds={picked}
          onSelectionChange={setPicked}
          selectionToolbar={
            <>
              {uses ? (
                <Button variant="tertiary" size="sm" startIcon={<TuneOutlined />} onClick={() => setUsage({ ids: picked, adding: false })}>
                  Edit Usage
                </Button>
              ) : null}
              <Button variant="tertiary" size="sm" startIcon={<DeleteOutline />} onClick={() => removeAll(picked)}>
                Remove
              </Button>
            </>
          }
          emptyTitle={q ? 'No Matching Applications' : 'No Applications Yet'}
          emptyMessage={
            q
              ? 'No application matches this search.'
              : policy.isDefault
                ? 'Every application has custom settings or a policy of its own.'
                : 'Add the applications that follow this policy.'
          }
          emptyAction={policy.isDefault || q ? undefined : add}
        />
      </div>
      )}

      <TableSelectDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add Applications"
        subtitle={
          uses
            ? 'Select applications, then choose what each follows this policy for.'
            : 'An application that already follows another policy moves to this one.'
        }
        icon={<AppsOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Application"
        descriptionHeader="Type"
        // A column per use needs the room, so the type is left to the info tip.
        descriptionPlacement={uses ? 'below-name' : 'column'}
        entity="application"
        showRisk={false}
        extraColumns={
          uses
            ? uses.options.map((o) => ({ id: o.id, header: o.currentHeader, width: 190 }))
            : [{ id: 'policy', header: 'Current Policy', width: 190 }]
        }
        renderAvatar={(r) => mark(r.id, r.name)}
        nameAdornment={(r) => {
          const a = apps.find((x) => x.id === r.id);
          return a ? <ApplicationTip app={a} /> : null;
        }}
        rows={apps
          .filter((a) => (kind.canAdd ? kind.canAdd(policy, a.id) : !covered.has(a.id)))
          .map((a) => ({
            id: a.id,
            name: a.name,
            description: uses ? '' : a.appType,
            data: uses
              ? Object.fromEntries(
                  uses.options.map((o) => [o.id, o.unavailable?.when(a.id) ? '—' : uses.current(a.id, o.id)]),
                )
              : { policy: kind.store.policyOf(a.id)?.name ?? kind.fallbackLabel(a.id) },
          }))}
        selectedIds={[]}
        onApply={(ids) => {
          if (ids.length === 0) return;
          // With more than one use, choose them before they are added.
          if (uses) return setUsage({ ids, adding: true });
          const next = kind.store.addApplications(policy.id, ids);
          if (next) onChange(next);
          toast.success(ids.length === 1 ? '1 application added.' : `${ids.length} applications added.`);
        }}
      />

      {uses ? (
        <PolicyUsageDialog
          open={usage !== null}
          onClose={() => setUsage(null)}
          adding={usage?.adding ?? false}
          applicationIds={usage?.ids ?? []}
          names={nameOf}
          options={uses.options}
          usesOf={(id) => uses.of(policy, id)}
          currentOf={uses.current}
          onSave={saveUsage}
        />
      ) : null}
    </div>
  );
}
