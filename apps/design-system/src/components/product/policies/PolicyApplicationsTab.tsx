'use client';

import * as React from 'react';
import AddIcon from '@mui/icons-material/Add';
import AppsOutlined from '@mui/icons-material/AppsOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Button, DataTable, InfoBanner, Input, Menu, TableSelectDrawer, useToast, type Column } from '@ds/components';
import { EntityAvatar } from '@/components/product/directory/EntityAvatar';
import { appTypeOf } from '@/components/product/directory/appResources';
import type { ApplicationRow } from '@/data/directory';
import type { AppPolicy } from '@/data/policy-store';
import type { PolicyKind } from './policyKind';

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
  const apps = kind.applications();
  const covered = new Set(kind.coveredIds(policy));
  const rows = apps.filter((a) => covered.has(a.id));
  const q = search.trim().toLowerCase();
  const shown = q ? rows.filter((a) => a.name.toLowerCase().includes(q) || a.appType.toLowerCase().includes(q)) : rows;

  const remove = (app: ApplicationRow) => {
    const next = kind.store.removeApplication(policy.id, app.id);
    if (next) onChange(next);
    setSearch('');
    toast.success(`${app.name} now ${kind.fallback.singular}.`);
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
        </div>
      ),
    },
    {
      id: 'type',
      header: 'Type',
      sortable: true,
      width: '30%',
      value: (a) => a.appType,
      render: (a) => <span className="text-text-secondary">{a.appType}</span>,
    },
  ];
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
              onClick: () => remove(a),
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
          <InfoBanner description={`Applications without custom settings or an active ${kind.name.toLowerCase()} are listed here automatically.`} />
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
      <div className="min-h-0 flex-1">
        <DataTable<ApplicationRow>
          columns={columns}
          rows={shown}
          fillHeight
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

      <TableSelectDrawer
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        title="Add Applications"
        subtitle="An application that already follows another policy moves to this one."
        icon={<AppsOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Application"
        descriptionHeader="Type"
        entity="application"
        showRisk={false}
        extraColumns={[{ id: 'policy', header: 'Current Policy', width: 190 }]}
        renderAvatar={(r) => mark(r.id, r.name)}
        rows={apps
          .filter((a) => !covered.has(a.id))
          .map((a) => ({
            id: a.id,
            name: a.name,
            description: a.appType,
            data: { policy: kind.store.policyOf(a.id)?.name ?? kind.fallbackLabel(a.id) },
          }))}
        selectedIds={[]}
        onApply={(ids) => {
          if (ids.length === 0) return;
          const next = kind.store.addApplications(policy.id, ids);
          if (next) onChange(next);
          toast.success(ids.length === 1 ? '1 application added.' : `${ids.length} applications added.`);
        }}
      />
    </div>
  );
}
