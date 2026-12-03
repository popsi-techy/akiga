'use client';

import * as React from 'react';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import SwapHorizOutlined from '@mui/icons-material/SwapHorizOutlined';
import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import {
  Avatar,
  Button,
  Card,
  DataTable,
  EmptyState,
  InfoBanner,
  Input,
  Modal,
  NavList,
  PeekSlot,
  Select,
  StatusChip,
  TextArea,
  Tooltip,
  useToast,
  type Column,
} from '@ds/components';
import { listWorkforceIdentities } from '@/data/directory';
import { KIND, transferItems, type Group, type Item, type Kind } from './DisableIdentityModal';
import { ApplicationCell } from './appResources';
import { personOptions } from './personOptions';
import { OwnershipPeek } from './OwnershipPeek';

/** Per kind: where an item opens, whether it is a person, and who an item is handed to. */
const ROW: Record<Kind, { href: (id: string) => string; person: boolean; role: string; noun: string }> = {
  reports: { href: (id) => `/iga/directory/user-identities/${id}`, person: true, role: 'Manager', noun: 'Direct Report' },
  sponsor: { href: (id) => `/iga/directory/external-identities/${id}`, person: true, role: 'Sponsor', noun: 'External Identity' },
  application: { href: (id) => `/iga/directory/applications/${id}`, person: false, role: 'Owner', noun: 'Application' },
  entitlement: { href: (id) => `/iga/directory/entitlements/${id}`, person: false, role: 'Owner', noun: 'Entitlement' },
  'technical-role': { href: (id) => `/iga/directory/technical-roles/${id}`, person: false, role: 'Owner', noun: 'Technical Role' },
  'business-role': { href: (id) => `/iga/directory/business-roles/${id}`, person: false, role: 'Owner', noun: 'Business Role' },
  'governance-team': { href: (id) => `/iga/directory/governance-teams/${id}`, person: false, role: 'Reviewer', noun: 'Governance Team' },
  'sod-policy': { href: (id) => `/iga/sod-policies/${id}`, person: false, role: 'Owner', noun: 'SoD Policy' },
};

const isPeople = (k: Kind) => k === 'reports' || k === 'sponsor';

/**
 * Ownership: what a user identity is accountable for, laid out like an application's Owners tab.
 * The rail lists each kind (direct reports, sponsored externals, owned applications, entitlements,
 * roles, team seats, policies) with its count; the table lists that kind's items, each with
 * Reassign, and checking rows reassigns them together.
 *
 * Disabling someone sends the administrator here, so the hand-over happens with the full list in
 * view rather than inside a confirmation popup.
 */
export function OwnershipTab({
  identity,
  groups,
  canReassign,
  onReassign,
  onChanged,
}: {
  identity: { id: string; name: string };
  groups: Group[];
  /** A disabled identity has already handed everything over. */
  canReassign: boolean;
  /** Reassign Work: move everything at once. */
  onReassign: () => void;
  /** Runs after items are reassigned, so the caller re-reads the ownership. */
  onChanged: () => void;
}) {
  const toast = useToast();
  const [view, setView] = React.useState<Kind | null>(null);
  const [search, setSearch] = React.useState('');
  const [selected, setSelected] = React.useState<string[]>([]);
  const [moving, setMoving] = React.useState<Item[] | null>(null);
  // Transfer All: every item of every kind to one user identity, the usual successor case.
  const [movingAll, setMovingAll] = React.useState(false);
  // The row open in the side panel. Rows peek in place; the panel links to the full page.
  const [peekId, setPeekId] = React.useState<string | null>(null);
  const [target, setTarget] = React.useState('');
  // Why the work moves: kept with the reassignment, so a later review can see the reason.
  const [justification, setJustification] = React.useState('');

  // The chosen kind, or the first one left when it empties after a reassignment.
  const group = groups.find((g) => g.kind === view) ?? groups[0] ?? null;
  const kind = group?.kind ?? null;
  React.useEffect(() => {
    setSelected([]);
    setSearch('');
    setPeekId(null);
  }, [kind]);

  const people = React.useMemo(
    () => (moving || movingAll ? listWorkforceIdentities().filter((p) => p.id !== identity.id && p.status === 'active') : []),
    [moving, movingAll, identity.id],
  );

  if (!group || !kind) {
    return (
      <div className="rounded-lg border border-border bg-surface">
        <EmptyState
          icon={<AssignmentIndOutlined />}
          title="No Ownership"
          description="This user identity has no direct reports and owns no applications, entitlements, roles or policies."
        />
      </div>
    );
  }

  const r = ROW[kind];
  const q = search.trim().toLowerCase();
  const rows = q ? group.items.filter((i) => i.name.toLowerCase().includes(q) || (i.applicationName ?? '').toLowerCase().includes(q)) : group.items;
  const hasApps = group.items.some((i) => i.applicationName);
  const peekItem = group.items.find((i) => i.id === peekId) ?? null;
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  const closeMove = () => {
    setMoving(null);
    setMovingAll(false);
    setTarget('');
    setJustification('');
  };
  const reassign = () => {
    const note = justification.trim();
    if (!target || !note || (!moving && !movingAll)) return;
    const to = people.find((p) => p.id === target)?.name ?? 'the user identity';
    if (movingAll) {
      for (const g of groups) transferItems(identity.id, g.kind, g.items, target, note);
      toast.success(`All ownership transferred from ${identity.name} to ${to}.`);
    } else if (moving) {
      transferItems(identity.id, kind, moving, target, note);
      toast.success(moving.length === 1 ? `${moving[0].name} reassigned to ${to}.` : `${moving.length} items reassigned to ${to}.`);
    }
    closeMove();
    setSelected([]);
    onChanged();
  };

  const columns: Column<Item>[] = [
    {
      id: 'name',
      header: r.noun,
      width: 300,
      render: (i) => (
        <span className="flex min-w-0 items-center gap-3">
          <Avatar name={i.name} size="s" kind={r.person ? 'person' : 'entity'} />
          <span className="min-w-0 truncate">{i.name}</span>
        </span>
      ),
    },
    ...(hasApps
      ? [{ id: 'application', header: 'Application', width: 220, render: (i: Item) => <ApplicationCell id={i.applicationId} name={i.applicationName} /> }]
      : []),
    ...(isPeople(kind)
      ? []
      : [
          {
            id: 'others',
            header: kind === 'governance-team' ? 'Other Reviewers' : 'Other Owners',
            width: 160,
            render: (i: Item) =>
              i.orphaned ? (
                <StatusChip intent="warning" dot={false} label={kind === 'governance-team' ? 'Sole Reviewer' : 'Sole Owner'} />
              ) : (
                <span className="text-text-secondary">{i.otherOwners ?? 1}</span>
              ),
          },
        ]),
    ...(canReassign
      ? [
          {
            id: 'actions',
            header: 'Actions',
            align: 'right' as const,
            width: 88,
            render: (i: Item) => (
              <span className="flex justify-end" onClick={(e) => e.stopPropagation()}>
                <Tooltip title={`Reassign ${r.noun.toLowerCase()}`}>
                  <button
                    type="button"
                    aria-label={`Reassign ${i.name}`}
                    onClick={() => setMoving([i])}
                    className="grid h-7 w-7 place-items-center rounded-md text-icon transition-colors hover:bg-surface-hover hover:text-text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                  >
                    <SwapHorizOutlined sx={{ fontSize: 18 }} />
                  </button>
                </Tooltip>
              </span>
            ),
          },
        ]
      : []),
  ];

  return (
    <div className="flex h-full min-h-0 flex-col">
      {canReassign && (
        // Above the rail and the table, because it acts on every kind: one successor takes everything.
        <InfoBanner
          className="mb-4 shrink-0"
          tone="info"
          title="Transfer All Ownership"
          description={`Hand all ${total} items ${identity.name} manages, sponsors, owns or reviews to one user identity.`}
          layout="stacked"
          actionPlacement="end"
          action={
            <Button variant="secondary" startIcon={<SwapHorizOutlined />} onClick={() => setMovingAll(true)}>
              Transfer All
            </Button>
          }
        />
      )}
      <div className="grid min-h-0 flex-1 grid-cols-[240px_minmax(0,1fr)] gap-5">
        <Card padding="2xs" className="h-full min-h-0 w-[240px]">
          <NavList
            ariaLabel="Ownership type"
            value={kind}
            onChange={(id) => setView(id as Kind)}
            items={groups.map((g) => ({
              id: g.kind,
              icon: <span className="inline-flex [&>svg]:!h-[18px] [&>svg]:!w-[18px]">{KIND[g.kind].icon}</span>,
              label: KIND[g.kind].list,
              count: g.items.length,
            }))}
          />
        </Card>

        <div className="flex min-h-0 flex-1 flex-col">
          <div className="mb-3 flex shrink-0 items-center gap-3">
            <div className="min-w-0 max-w-sm flex-1">
              <Input
                placeholder={`Search by name e.g. ${group.items[0]?.name ?? 'Finance Admin'}`}
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
          </div>
          <div className="flex min-h-0 flex-1">
            <div className="min-h-0 min-w-0 flex-1">
            <DataTable<Item>
              layout="fixed"
              columns={columns}
              rows={rows}
              fillHeight
              stickyFirstColumn={false}
              selectable={canReassign}
              selectedIds={canReassign ? selected : undefined}
              onSelectionChange={setSelected}
              highlightSelectedRows={canReassign}
              selectionToolbar={
                selected.length > 0 ? (
                  <Button size="sm" variant="secondary" startIcon={<SwapHorizOutlined />} onClick={() => setMoving(group.items.filter((i) => selected.includes(i.id)))}>
                    Reassign
                  </Button>
                ) : undefined
              }
              onRowClick={(i) => setPeekId(i.id)}
              emptyTitle="No Matches"
              emptyMessage="Try a different name."
            />
            </div>
            <PeekSlot open={peekItem !== null}>
              {peekItem && <OwnershipPeek key={peekItem.id} kind={kind} item={peekItem} onClose={() => setPeekId(null)} />}
            </PeekSlot>
          </div>
        </div>
      </div>

      <Modal
        open={moving !== null || movingAll}
        onClose={closeMove}
        icon={<SwapHorizOutlined />}
        title={
          movingAll
            ? 'Transfer All Ownership'
            : moving?.length === 1
              ? `Reassign ${moving[0].name}`
              : `Reassign ${moving?.length ?? 0} ${KIND[kind].list.replace(/^Owned /, '')}`
        }
        subtitle={
          movingAll
            ? `All ${total} items ${identity.name} manages, sponsors, owns or reviews go to one user identity.`
            : KIND[kind].effect
        }
        width={480}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={closeMove}>
              Cancel
            </Button>
            <Button variant="primary" disabled={!target || !justification.trim()} onClick={reassign}>
              {movingAll ? 'Transfer All' : 'Reassign'}
            </Button>
          </div>
        }
      >
        <Select
          label={movingAll ? 'Transfer All Ownership To' : `New ${r.role}`}
          required
          searchable
          searchPlaceholder="Search by name or email"
          placeholder="Select user identity"
          options={personOptions(people)}
          value={target}
          onChange={setTarget}
        />
        <div className="mt-4">
          <TextArea
            label="Justification"
            required
            rows={3}
            placeholder="Enter the reason e.g. Moved to the Finance team on Dec 1, 2026"
            value={justification}
            onChange={(e) => setJustification(e.target.value)}
          />
        </div>
      </Modal>
    </div>
  );
}

export default OwnershipTab;
