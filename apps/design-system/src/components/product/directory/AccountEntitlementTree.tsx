'use client';

/**
 * An app account's entitlements as a list of what is assigned (the parents), each opening onto a
 * table of the entitlements it grants through links (its children), with its own search.
 *
 * One place for "what does this account hold, and where does each piece come from": the assigned
 * entitlement is the row the reader acts on (open it, remove it), and what it brings with it sits
 * inside it, instead of on a second tab that repeats the assigned ones.
 */
import * as React from 'react';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ExpandMore from '@mui/icons-material/ExpandMore';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import { Avatar, DataTable, Input, Menu, StatusChip, type Column } from '@ds/components';
import { EntitlementStatusChip, entitlementMeta } from './appResources';
import { RiskScoreChip } from './RiskScoreChip';
import { listLinks } from '@/data/entitlement-links';
import { listEntitlementRows, type EntitlementRow } from '@/data/directory';

interface ChildRow {
  id: string;
  entitlement: EntitlementRow;
  /** The entitlements between the assigned one and this one, in order. Empty when it is granted straight from the parent. */
  via: EntitlementRow[];
}

/** Everything one entitlement grants through "gives" links, at any depth, each with its shortest chain. */
function childrenOf(parent: EntitlementRow, ents: Map<string, EntitlementRow>, links: ReturnType<typeof listLinks>): ChildRow[] {
  const gives = links.filter((l) => l.kind === 'gives');
  const seen = new Set([parent.id]);
  const out: ChildRow[] = [];
  const queue: EntitlementRow[][] = [[parent]];
  while (queue.length) {
    const path = queue.shift() as EntitlementRow[];
    const tail = path[path.length - 1];
    for (const l of gives) {
      if (l.parentId !== tail.id || seen.has(l.childId)) continue;
      const child = ents.get(l.childId);
      if (!child) continue;
      seen.add(child.id);
      out.push({ id: child.id, entitlement: child, via: path.slice(1) });
      queue.push([...path, child]);
    }
  }
  return out;
}

export function AccountEntitlementTree({
  entitlements,
  onOpen,
  onRemove,
}: {
  /** The entitlements assigned to the account. */
  entitlements: EntitlementRow[];
  /** Open an entitlement, parent or child, beside the list. */
  onOpen: (e: EntitlementRow) => void;
  onRemove: (e: EntitlementRow) => void;
}) {
  const tree = React.useMemo(() => {
    const ents = new Map(listEntitlementRows().map((e) => [e.id, e]));
    const links = listLinks();
    return entitlements.map((p) => ({ parent: p, children: childrenOf(p, ents, links) }));
  }, [entitlements]);
  // The first assigned entitlement starts open, so the page shows what the list holds.
  const [open, setOpen] = React.useState<Set<string>>(() => new Set(tree.slice(0, 1).map((t) => t.parent.id)));
  const toggle = (id: string) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  return (
    <div className="overflow-hidden rounded-lg border border-border bg-surface">
      <table className="w-full table-fixed border-collapse text-left">
        <thead>
          <tr className="text-caption text-text-tertiary">
            <th className="w-10 px-2 py-2 font-normal" />
            <th className="w-[16%] px-2 py-2 font-normal">Entitlement</th>
            <th className="px-2 py-2 font-normal">Description</th>
            <th className="w-[12%] px-2 py-2 font-normal">Application</th>
            <th className="w-[11%] px-2 py-2 font-normal">Type</th>
            <th className="w-[10%] px-2 py-2 font-normal">Valid Till</th>
            <th className="w-[10%] px-2 py-2 font-normal">Granted By</th>
            <th className="w-[13%] px-2 py-2 font-normal">Risk Score</th>
            <th className="w-[10%] px-2 py-2 font-normal">Status</th>
            <th className="w-10 px-2 py-2 font-normal">
              <span className="sr-only">Actions</span>
            </th>
          </tr>
        </thead>
        <tbody>
          {tree.map(({ parent, children }) => {
            const isOpen = open.has(parent.id) && children.length > 0;
            const meta = entitlementMeta(parent.id, parent.name);
            return (
              <React.Fragment key={parent.id}>
                <tr className="border-t border-border">
                  <td className="px-2 py-2">
                    {children.length > 0 ? (
                      <button
                        type="button"
                        aria-expanded={isOpen}
                        aria-label={`${isOpen ? 'Hide' : 'Show'} what ${parent.name} grants`}
                        onClick={() => toggle(parent.id)}
                        className="grid h-7 w-7 place-items-center rounded-md p-0 text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                      >
                        {isOpen ? <ExpandMore sx={{ fontSize: 20 }} /> : <ChevronRight sx={{ fontSize: 20 }} />}
                      </button>
                    ) : null}
                  </td>
                  <td className="px-2 py-2">
                    <span className="flex min-w-0 items-center gap-2">
                      <Avatar name={parent.name} size="s" kind="entity" />
                      <button
                        type="button"
                        onClick={() => onOpen(parent)}
                        title={parent.name}
                        className="min-w-0 truncate p-0 text-left text-body-sm-strong text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                      >
                        {parent.name}
                      </button>
                    </span>
                  </td>
                  <td className="truncate px-2 py-2 text-body-sm text-text-secondary" title={parent.description || undefined}>
                    {parent.description || '—'}
                  </td>
                  <td className="truncate px-2 py-2 text-body-sm text-text-secondary" title={parent.applicationName}>
                    {parent.applicationName}
                  </td>
                  <td className="px-2 py-2">
                    <StatusChip intent="neutral" dot={false} label={meta.type} />
                  </td>
                  {/* No end date is stored on an assignment, so it reads as permanent. */}
                  <td className="truncate px-2 py-2 text-body-sm text-text-secondary">Permanent</td>
                  <td className="truncate px-2 py-2 text-body-sm text-text-secondary">Direct</td>
                  <td className="px-2 py-2">
                    <RiskScoreChip score={parent.risk} />
                  </td>
                  <td className="px-2 py-2">
                    <EntitlementStatusChip active={meta.active} />
                  </td>
                  <td className="px-2 py-2">
                    <Menu
                      ariaLabel={`Actions for ${parent.name}`}
                      items={[{ label: 'Remove', icon: <DeleteOutline sx={{ fontSize: 18 }} />, danger: true, onClick: () => onRemove(parent) }]}
                    />
                  </td>
                </tr>
                {isOpen && (
                  <tr className="border-t border-border">
                    <td colSpan={10} className="bg-subtle p-0">
                      <ChildTable parent={parent} rows={children} onOpen={onOpen} />
                    </td>
                  </tr>
                )}
              </React.Fragment>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

function ChildTable({ parent, rows, onOpen }: { parent: EntitlementRow; rows: ChildRow[]; onOpen: (e: EntitlementRow) => void }) {
  const [query, setQuery] = React.useState('');
  const q = query.trim().toLowerCase();
  const shown = q ? rows.filter((r) => r.entitlement.name.toLowerCase().includes(q) || r.via.some((v) => v.name.toLowerCase().includes(q))) : rows;

  const columns: Column<ChildRow>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      width: '22%',
      sortable: true,
      value: (r) => r.entitlement.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.entitlement.name} size="s" kind="entity" />
          <span className="truncate">{r.entitlement.name}</span>
        </span>
      ),
    },
    {
      id: 'description',
      header: 'Description',
      width: '30%',
      value: (r) => r.entitlement.description,
      render: (r) => (
        <span className="block truncate text-text-secondary" title={r.entitlement.description || undefined}>
          {r.entitlement.description || '—'}
        </span>
      ),
    },
    {
      id: 'via',
      header: 'Granted Through',
      width: '30%',
      value: (r) => r.via.map((v) => v.name).join(' '),
      render: (r) => (
        // The chain from the assigned entitlement down to this one's own parent.
        <span className="flex min-w-0 items-center gap-0.5 text-text-secondary" title={[parent, ...r.via].map((p) => p.name).join(' › ')}>
          {[parent, ...r.via].map((p, i) => (
            <React.Fragment key={p.id}>
              {i > 0 && <ChevronRight sx={{ fontSize: 16 }} className="shrink-0 text-icon-subtle" aria-hidden />}
              <span className="truncate">{p.name}</span>
            </React.Fragment>
          ))}
        </span>
      ),
    },
    { id: 'risk', header: 'Risk Score', width: '18%', sortable: true, value: (r) => r.entitlement.risk, render: (r) => <RiskScoreChip score={r.entitlement.risk} /> },
  ];

  return (
    <div className="px-4 pb-4 pt-3">
      <div className="mb-3 w-full max-w-xs">
        <Input
          size="sm"
          placeholder="Search by name e.g. Group Admin"
          aria-label={`Search what ${parent.name} grants`}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
        />
      </div>
      <DataTable
        layout="fixed"
        columns={columns}
        rows={shown}
        paginated={rows.length > 10}
        onRowClick={(r) => onOpen(r.entitlement)}
        emptyTitle="No Matching Entitlements"
        emptyMessage="No entitlement this one grants matches your search."
      />
    </div>
  );
}
