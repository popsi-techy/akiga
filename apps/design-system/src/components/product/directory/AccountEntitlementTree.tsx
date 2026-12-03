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
import { Avatar, DataTable, Input, Menu, type Column } from '@ds/components';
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
    <ul className="space-y-3">
      {tree.map(({ parent, children }) => {
        const isOpen = open.has(parent.id) && children.length > 0;
        return (
          <li key={parent.id} className="overflow-hidden rounded-lg border border-border bg-surface">
            <div className="flex items-center gap-3 px-4 py-3">
              {children.length > 0 ? (
                <button
                  type="button"
                  aria-expanded={isOpen}
                  aria-label={`${isOpen ? 'Hide' : 'Show'} what ${parent.name} grants`}
                  onClick={() => toggle(parent.id)}
                  className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  {isOpen ? <ExpandMore sx={{ fontSize: 20 }} /> : <ChevronRight sx={{ fontSize: 20 }} />}
                </button>
              ) : (
                <span className="h-7 w-7 shrink-0" aria-hidden />
              )}
              <Avatar name={parent.name} size="s" kind="entity" />
              <span className="min-w-0 flex-1">
                <button
                  type="button"
                  onClick={() => onOpen(parent)}
                  className="block max-w-full truncate text-left text-body-sm-strong text-text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  {parent.name}
                </button>
                <span className="block truncate text-caption text-text-secondary" title={parent.description}>
                  {children.length
                    ? `Grants ${children.length} ${children.length === 1 ? 'entitlement' : 'entitlements'} · ${parent.description}`
                    : parent.description || 'Grants no other entitlements.'}
                </span>
              </span>
              <RiskScoreChip score={parent.risk} />
              <Menu
                ariaLabel={`Actions for ${parent.name}`}
                items={[{ label: 'Remove', icon: <DeleteOutline sx={{ fontSize: 18 }} />, danger: true, onClick: () => onRemove(parent) }]}
              />
            </div>
            {isOpen && <ChildTable parent={parent} rows={children} onOpen={onOpen} />}
          </li>
        );
      })}
    </ul>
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
      width: '34%',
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
      id: 'via',
      header: 'Granted Through',
      width: '42%',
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
    { id: 'risk', header: 'Risk Score', width: '24%', sortable: true, value: (r) => r.entitlement.risk, render: (r) => <RiskScoreChip score={r.entitlement.risk} /> },
  ];

  return (
    <div className="border-t border-border bg-subtle px-4 pb-4 pt-3">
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
