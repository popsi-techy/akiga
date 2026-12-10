'use client';

/**
 * One dependency section of an entitlement's Linked Entitlements tab, of the same application.
 * Dependencies grant nothing; they are checks on what an app account holds.
 * - `requires` (**Prerequisites**): must be assigned before this entitlement.
 * - `requiredBy` (**Required For**): the other way round; this one is their prerequisite. Added
 *   from their side, so the section has no Add button.
 * - `paired` (**Paired With**): assigned and revoked together.
 *
 * Parents and children (where holders inherit access) are `EntitlementHierarchy`. All sections
 * share one link store and one Add drawer (`AddLinksDrawer`).
 */
import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Avatar,
  DataTable,
  Dialog,
  EmptyState,
  Input,
  PeekSlot,
  RowActions,
  StatusChip,
  Tooltip,
  Button,
  useToast,
  type Column,
} from '@ds/components';
import { listEntitlementRows, type EntitlementRow } from '@/data/directory';
import { dependenciesOf, isRedundantPrerequisite, removeLink, type Dependency, type DependencyKind } from '@/data/entitlement-links';
import { formatDateTime } from '@/lib/datetime';
import { ADD_ACTIONS, AddLinksDrawer, type AddAction } from './EntitlementHierarchy';
import { EntitlementPeekPanel } from './ApplicationInventoryTabs';

type Row = Dependency & { id: string };

/** Per section: its add action (none for Required For), what a row's removal is called, and its empty copy. */
const SECTION: Record<DependencyKind, { add?: AddAction; remove: string; removed: string; emptyTitle: string; empty: (n: string) => string }> = {
  requires: {
    add: 'requirement',
    remove: 'Remove Prerequisite',
    removed: 'Prerequisite removed.',
    emptyTitle: 'No Prerequisites',
    empty: (n) => `Entitlements that must be assigned before ${n} appear here.`,
  },
  requiredBy: {
    remove: 'Remove Prerequisite',
    removed: 'Prerequisite removed.',
    emptyTitle: 'Not Required for Any Entitlement',
    empty: (n) => `Entitlements that list ${n} as a prerequisite appear here. Add the prerequisite from their Linked Entitlements tab.`,
  },
  paired: {
    add: 'together',
    remove: 'Unpair',
    removed: 'Entitlements unpaired.',
    emptyTitle: 'No Paired Entitlements',
    empty: (n) => `Entitlements assigned and revoked together with ${n} appear here.`,
  },
};

export function EntitlementDependencies({
  entitlement,
  kind,
  onChanged,
}: {
  entitlement: EntitlementRow;
  kind: DependencyKind;
  onChanged?: () => void;
}) {
  const section = SECTION[kind];
  const toast = useToast();
  const [version, setVersion] = React.useState(0);
  const [query, setQuery] = React.useState('');
  const [adding, setAdding] = React.useState<AddAction | null>(null);
  const [removing, setRemoving] = React.useState<Dependency | null>(null);
  const [peekId, setPeekId] = React.useState<string | null>(null);

  const ents = React.useMemo(() => new Map(listEntitlementRows().map((e) => [e.id, e])), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const deps = React.useMemo(() => dependenciesOf(entitlement.id).filter((d) => d.kind === kind), [entitlement.id, kind, version]);
  const changed = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };

  const q = query.trim().toLowerCase();
  const rows: Row[] = deps
    .filter((d) => !q || d.entitlement.name.toLowerCase().includes(q))
    .sort((a, b) => a.entitlement.name.localeCompare(b.entitlement.name))
    .map((d) => ({ ...d, id: d.link.id }));

  const add = section.add;
  const addMenu = add ? (
    <Button startIcon={<AddOutlined />} onClick={() => setAdding(add)}>
      {ADD_ACTIONS[add].label}
    </Button>
  ) : null;

  const columns: Column<Row>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      width: '34%',
      sortable: true,
      value: (r) => r.entitlement.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.entitlement.name} size="s" kind="entity" />
          <span className="min-w-0 truncate text-body-sm-strong text-text-primary">{r.entitlement.name}</span>
          {isRedundantPrerequisite(r.link) && (
            // A circle formed after the prerequisite (from a sync): it cannot be unmet while the circle stands.
            <Tooltip title={`${entitlement.name} and ${r.entitlement.name} are in a circular link, so holding one always gives the other. This prerequisite has no effect until the loop is broken.`}>
              <span className="inline-flex shrink-0">
                <StatusChip intent="warning" dot={false} label="No Effect" />
              </span>
            </Tooltip>
          )}
        </span>
      ),
    },
    {
      id: 'description',
      header: 'Description',
      width: '38%',
      value: (r) => r.entitlement.description,
      render: (r) => (
        <span className="block truncate text-text-secondary" title={r.entitlement.description || undefined}>
          {r.entitlement.description || '—'}
        </span>
      ),
    },
    { id: 'on', header: 'Linked On', width: 184, sortable: true, value: (r) => r.link.createdAt, render: (r) => formatDateTime(r.link.createdAt) },
    {
      id: 'actions',
      header: 'Actions',
      width: 96,
      align: 'right',
      render: (r) => (
        <RowActions onRemove={() => setRemoving(r)} removeLabel={`${section.remove} ${r.entitlement.name}`} removeTooltip={section.remove} />
      ),
    },
  ];

  const removalText = (d: Dependency) => {
    const p = ents.get(d.link.parentId)?.name;
    const c = ents.get(d.link.childId)?.name;
    return d.kind === 'paired'
      ? `${p} and ${c} will no longer be paired. Holding one without the other is no longer flagged.`
      : `${p} will no longer require ${c}. Holding it without ${c} is no longer flagged.`;
  };

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {deps.length === 0 ? (
        <div className="grid h-full place-items-center">
          <EmptyState
            size="md"
            icon={<RuleOutlined />}
            title={section.emptyTitle}
            description={section.empty(entitlement.name)}
            action={addMenu ?? undefined}
          />
        </div>
      ) : (
        <>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
            <div className="w-full max-w-sm">
              <Input
                placeholder="Search by name e.g. Multi-Factor Authentication"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                aria-label="Search linked entitlements"
              />
            </div>
            {addMenu}
          </div>
          <div className="flex min-h-0 flex-1">
            <div className="min-h-0 min-w-0 flex-1">
              <DataTable
                layout="fixed"
                fillHeight
                columns={columns}
                rows={rows}
                onRowClick={(r) => setPeekId(r.entitlement.id === peekId ? null : r.entitlement.id)}
                emptyTitle="No Matching Entitlements"
                emptyMessage="Try a different name."
              />
            </div>
            <PeekSlot open={peekId !== null}>
              {peekId && ents.get(peekId) && <EntitlementPeekPanel entitlement={ents.get(peekId)!} onClose={() => setPeekId(null)} />}
            </PeekSlot>
          </div>
        </>
      )}

      <AddLinksDrawer
        subject={adding ? entitlement : null}
        action={adding}
        onClose={() => setAdding(null)}
        onAdded={(count, action, note) => {
          setAdding(null);
          changed();
          toast.success(`${count} ${count === 1 ? 'entitlement' : 'entitlements'} ${ADD_ACTIONS[action].added}.${note ? ` ${note}` : ''}`);
        }}
      />

      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        tone="danger"
        title={`${section.remove}?`}
        confirmLabel={section.remove}
        onConfirm={() => {
          if (!removing) return;
          removeLink(removing.link.id);
          setRemoving(null);
          changed();
          toast.success(section.removed);
        }}
      >
        {removing && removalText(removing)}
      </Dialog>
    </div>
  );
}
