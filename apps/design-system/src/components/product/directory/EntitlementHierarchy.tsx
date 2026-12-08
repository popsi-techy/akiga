'use client';

/**
 * An entitlement's Hierarchy tab: the entitlements it is linked to, of the same application.
 *
 * List (the default) or Graph. The graph reads left to right: parents (what gives access to this one) on the
 * left, this entitlement in the middle, children (what it gives access to, requires, or is held
 * with) on the right. Every level each way is shown. Each line names its link.
 *
 * Add Link (the + on each card in the graph) offers Add Child, Add Parent, Add Requirement and
 * Add Held-Together Link; each opens a table of the same application's entitlements that can be
 * linked that way. A link is removed
 * from the list, or by selecting its line in the graph. Links never cross applications and never
 * duplicate (see `entitlement-links`).
 *
 * A loop of "gives access to" (A gives B, B gives A) is not a parent and a child: each grants the
 * other, so they are peers. Every member of a loop sits in the same column, joined by one line
 * labelled "Grant each other", and a warning above the graph names the loop.
 */
import * as React from 'react';
import { useRouter } from 'next/navigation';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
import LinkOffOutlined from '@mui/icons-material/LinkOffOutlined';
import LinkOutlined from '@mui/icons-material/LinkOutlined';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Avatar,
  Button,
  DataTable,
  Dialog,
  EmptyState,
  InfoBanner,
  Input,
  Menu,
  PeekSlot,
  RelationshipCanvas,
  RowActions,
  SegmentedControl,
  SplitButton,
  StatusChip,
  Tooltip,
  useToast,
  type CanvasEdge,
  type CanvasNode,
  type Column,
  type MenuActionItem,
} from '@ds/components';
import { TableSelectDrawer, type TableSelectRow } from '@/components/product/automation/TableSelectDrawer';
import { listEntitlementRows, type EntitlementRow } from '@/data/directory';
import {
  LINK_LABEL,
  LINK_VERB,
  addLink,
  linkProblem,
  linkWarning,
  listLinks,
  loopGroupOf,
  removeLink,
  type EntitlementLink,
  type LinkKind,
} from '@/data/entitlement-links';
import { formatDate } from '@/lib/datetime';
import { entitlementMeta } from './appResources';
import { EntitlementPeekPanel } from './ApplicationInventoryTabs';

interface Placed {
  entitlement: EntitlementRow;
  /** Negative: a parent level; positive: a child level; 0: this entitlement. */
  level: number;
  /** The link that connects it towards this entitlement. */
  link?: EntitlementLink;
}

/**
 * Walks the links out from the subject, all the way each way. Children follow links out of an
 * entitlement; parents follow links into it.
 */
function walk(subject: EntitlementRow, links: EntitlementLink[], ents: Map<string, EntitlementRow>) {
  // A loop of grants moves as one: its members are peers, so they always share a level.
  const groups = new Map<string, string[]>();
  const groupOf = (id: string) => {
    let g = groups.get(id);
    if (!g) {
      g = loopGroupOf(id, links);
      for (const m of g) groups.set(m, g);
    }
    return g;
  };
  const sameGroup = (a: string, b: string) => groupOf(a).includes(b);
  const all = new Map<string, Placed>();
  /** Places an entitlement and its loop peers; returns the ones newly placed. */
  const place = (id: string, level: number, link?: EntitlementLink) =>
    groupOf(id).filter((m) => {
      const ent = ents.get(m);
      if (!ent || all.has(m)) return false;
      all.set(m, { entitlement: ent, level, link: m === id ? link : links.find((l) => l.childId === m && sameGroup(l.parentId, m)) });
      return true;
    });
  const start = place(subject.id, 0);
  const go = (dir: 1 | -1) => {
    let frontier = start;
    for (let lvl = 1; frontier.length && lvl < 50; lvl++) {
      const next: string[] = [];
      for (const id of frontier) {
        for (const l of links) {
          const other = dir === 1 ? (l.parentId === id ? l.childId : null) : l.childId === id ? l.parentId : null;
          if (!other || all.has(other)) continue;
          next.push(...place(other, dir * lvl, l));
        }
      }
      frontier = next;
    }
  };
  go(1);
  go(-1);
  // Layered placement: each entitlement sits at its LONGEST distance from the subject, not its
  // shortest, so every line runs one way (left to right). With the shortest distance, a diamond
  // (two routes to one child, one longer) drew its longer route backwards across the graph.
  const reached = new Set(all.keys());
  const deepen = (dir: 1 | -1) => {
    for (let pass = 0; pass < reached.size; pass++) {
      let moved = false;
      for (const l of links) {
        const [from, to] = dir === 1 ? [l.parentId, l.childId] : [l.childId, l.parentId];
        const f = all.get(from);
        const t = all.get(to);
        if (!f || !t || sameGroup(from, to) || Math.sign(t.level) !== dir || (f.level !== 0 && Math.sign(f.level) !== dir)) continue;
        if (Math.abs(f.level) + 1 > Math.abs(t.level)) {
          const level = dir * (Math.abs(f.level) + 1);
          for (const m of groupOf(to)) {
            const pm = all.get(m);
            if (pm) all.set(m, { ...pm, level, link: m === to ? l : pm.link });
          }
          moved = true;
        }
      }
      if (!moved) break;
    }
  };
  deepen(1);
  deepen(-1);
  const placed = [...all.values()];
  // Every link between the entitlements reached, not only the path each was found by: a diamond
  // (two routes to one child) shows both of its routes.
  const edges = links.filter((l) => all.has(l.parentId) && all.has(l.childId));
  // Loops on screen, each once, for the warning above the graph.
  const loops = [...new Set(placed.map((p) => groupOf(p.entitlement.id)))].filter((g) => g.length > 1);
  return { placed, edges, loops };
}

/** A "gives" link whose reverse is also a link: the pair grants each other. */
const isMutual = (l: EntitlementLink, links: EntitlementLink[]) =>
  l.kind === 'gives' && links.some((r) => r.kind === 'gives' && r.parentId === l.childId && r.childId === l.parentId);

const levelName = (level: number) =>
  level === 0 ? 'This Entitlement' : level < 0 ? (level === -1 ? 'Parent' : `Parent Level ${-level}`) : level === 1 ? 'Child' : `Child Level ${level}`;

export function EntitlementHierarchy({ entitlement, onChanged }: { entitlement: EntitlementRow; onChanged?: () => void }) {
  const router = useRouter();
  const toast = useToast();
  const [version, setVersion] = React.useState(0);
  const [view, setView] = React.useState<'graph' | 'list'>('list');
  const [query, setQuery] = React.useState('');
  // The action, and the entitlement it links from: this one, or a card picked in the graph.
  const [adding, setAdding] = React.useState<{ action: AddAction; fromId: string } | null>(null);
  const [removing, setRemoving] = React.useState<EntitlementLink | null>(null);
  const [selectedEdge, setSelectedEdge] = React.useState<string | null>(null);
  // An entitlement selected in the graph opens beside it, so the hierarchy stays in view.
  const [peekId, setPeekId] = React.useState<string | null>(null);

  const ents = React.useMemo(() => new Map(listEntitlementRows().map((e) => [e.id, e])), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const links = React.useMemo(() => listLinks(), [version]);
  const { placed, edges, loops } = React.useMemo(() => walk(entitlement, links, ents), [entitlement, links, ents]);
  // Open sides in the graph, keyed `id|children` or `id|parents`. It opens on the subject's column alone.
  const [expanded, setExpanded] = React.useState<ReadonlySet<string>>(new Set());
  React.useEffect(() => setExpanded(new Set()), [entitlement.id]);

  const changed = () => {
    setVersion((v) => v + 1);
    onChanged?.();
  };

  /**
   * The next level out from a card, away from the subject: children on the child side, parents on
   * the parent side, and both for the subject and its peers. Lines within a level are not a step.
   */
  const nextOf = React.useMemo(() => {
    const levelOf = new Map(placed.map((p) => [p.entitlement.id, p.level]));
    const out = new Map<string, Record<Side, string[]>>();
    for (const p of placed) {
      const id = p.entitlement.id;
      const L = p.level;
      const children = new Set<string>();
      const parents = new Set<string>();
      for (const l of edges) {
        if (L >= 0 && l.parentId === id && (levelOf.get(l.childId) ?? 0) > L) children.add(l.childId);
        if (L <= 0 && l.childId === id && (levelOf.get(l.parentId) ?? 0) < L) parents.add(l.parentId);
      }
      out.set(id, { children: [...children], parents: [...parents] });
    }
    return out;
  }, [placed, edges]);

  // What the graph shows: the subject's column, then the next level of every open side. Closing a
  // side hides what only it led to.
  const visible = React.useMemo(() => {
    const shown = new Set(placed.filter((p) => p.level === 0).map((p) => p.entitlement.id));
    const queue = [...shown];
    while (queue.length) {
      const id = queue.shift() as string;
      for (const side of ['children', 'parents'] as Side[]) {
        if (!expanded.has(`${id}|${side}`)) continue;
        for (const n of nextOf.get(id)?.[side] ?? []) {
          if (shown.has(n)) continue;
          shown.add(n);
          queue.push(n);
        }
      }
    }
    return shown;
  }, [placed, nextOf, expanded]);
  const graphPlaced = placed.filter((p) => visible.has(p.entitlement.id));
  const graphEdges = edges.filter((l) => visible.has(l.parentId) && visible.has(l.childId));
  const toggle = (id: string) =>
    setExpanded((s) => {
      const next = new Set(s);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const levels = [...new Set(graphPlaced.map((p) => p.level))].sort((a, b) => a - b);
  const minLevel = levels[0] ?? 0;
  const nodes: CanvasNode[] = graphPlaced.map((p) => ({ id: p.entitlement.id, column: p.level - minLevel }));
  const canvasEdges: CanvasEdge[] = graphEdges
    // A pair that grants each other is one line, not two lobes: the reverse link is dropped.
    .filter((l) => !(isMutual(l, graphEdges) && l.parentId > l.childId))
    .map((l) => {
      const mutual = isMutual(l, graphEdges);
      return {
        id: l.id,
        source: l.parentId,
        target: l.childId,
        label: mutual ? 'Grant each other' : LINK_VERB[l.kind],
        // A check, not a grant: drawn dashed so access-giving lines read as the solid ones.
        inactive: l.kind !== 'gives',
        // Most lines give access: their label waits for hover, so only the checks and loops are labelled at rest.
        quiet: l.kind === 'gives' && !mutual,
      };
    });
  const selected = edges.find((l) => l.id === selectedEdge) ?? null;
  const peers = new Set(loops.flat());
  const others = placed.filter((p) => p.entitlement.id !== entitlement.id).sort((a, b) => a.level - b.level || a.entitlement.name.localeCompare(b.entitlement.name));

  const addItemsFor = (fromId: string): MenuActionItem[] =>
    (Object.keys(ADD_ACTIONS) as AddAction[]).map((a) => ({
      group: ADD_ACTIONS[a].group,
      label: ADD_ACTIONS[a].label,
      description: ADD_ACTIONS[a].description,
      icon: ADD_ACTIONS[a].icon,
      onClick: () => setAdding({ action: a, fromId }),
    }));
  const addItems = addItemsFor(entitlement.id);

  // Most links add a child; the other three kinds wait on the caret.
  const addLinkMenu = (
    <SplitButton
      label={ADD_ACTIONS.child.label}
      startIcon={<AddOutlined />}
      onClick={() => setAdding({ action: 'child', fromId: entitlement.id })}
      items={addItems.filter((i) => i.label !== ADD_ACTIONS.child.label)}
      menuLabel="More ways to add a link"
    />
  );
  const listing = view === 'list' && others.length > 0;

  // The view switch on its own row; the list's search and Add Link sit on the row under it.
  // In the graph each card has its own + menu, so Add Link shows here only when nothing is linked.
  const toolbar = (
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
      <SegmentedControl
        variant="inline"
        ariaLabel="Hierarchy view"
        value={view}
        onChange={(v) => setView(v as 'graph' | 'list')}
        options={[
          { value: 'list', label: 'List' },
          { value: 'graph', label: 'Graph' },
        ]}
      />
      {others.length === 0 && addLinkMenu}
    </div>
  );

  const q = query.trim().toLowerCase();
  const listRows = others.filter((p) => !q || p.entitlement.name.toLowerCase().includes(q)).map((p) => ({ ...p, id: p.entitlement.id }));

  const columns: Column<Placed & { id: string }>[] = [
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
      id: 'level',
      header: 'Relationship',
      width: '18%',
      sortable: true,
      value: (r) => r.level,
      render: (r) => <span className="text-text-secondary">{r.level === 0 ? 'Peer (Loop)' : levelName(r.level)}</span>,
    },
    {
      id: 'kind',
      header: 'Link Type',
      width: '20%',
      sortable: true,
      value: (r) => (r.link ? LINK_LABEL[r.link.kind] : ''),
      render: (r) => (r.link ? <StatusChip intent="neutral" dot={false} label={LINK_LABEL[r.link.kind]} /> : null),
    },
    { id: 'on', header: 'Linked On', width: '16%', sortable: true, value: (r) => r.link?.createdAt ?? '', render: (r) => (r.link ? formatDate(r.link.createdAt) : '—') },
    {
      id: 'actions',
      header: 'Actions',
      width: 96,
      align: 'right',
      render: (r) => (
        <RowActions
          onInfo={() => router.push(`/iga/directory/entitlements/${r.entitlement.id}`)}
          infoLabel={`View details for ${r.entitlement.name}`}
          onRemove={() => r.link && setRemoving(r.link)}
          removeLabel={`Remove link to ${r.entitlement.name}`}
          removeTooltip="Remove Link"
        />
      ),
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col gap-4">
      {toolbar}

      {others.length === 0 ? (
        <div className="rounded-lg border border-border py-12">
          <EmptyState
            icon={<AccountTreeOutlined />}
            title="No Linked Entitlements"
            description={`Link entitlements of ${entitlement.applicationName} that this one gives access to, requires, or must be held with.`}
          />
        </div>
      ) : view === 'graph' ? (
        <>
          {loops.map((g) => (
            <InfoBanner
              key={g.join()}
              tone="warning"
              title="Loop of Grants"
              description={`${g.map((id) => ents.get(id)?.name ?? id).join(' and ')} grant each other, so holding any of them gives all of them. They are shown side by side as peers. Remove one of the links if the loop is not intended.`}
            />
          ))}
          {selected && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-subtle px-4 py-2.5">
              <p className="min-w-0 text-body-sm text-text-primary">
                <span className="text-body-sm-medium">{ents.get(selected.parentId)?.name}</span>{' '}
                {isMutual(selected, links) ? 'and' : LINK_LABEL[selected.kind].toLowerCase()}{' '}
                <span className="text-body-sm-medium">{ents.get(selected.childId)?.name}</span>
                {isMutual(selected, links) && ' grant each other'}
                <span className="text-text-secondary"> · Linked {formatDate(selected.createdAt)}</span>
              </p>
              <Button variant="secondary" size="sm" startIcon={<LinkOffOutlined />} onClick={() => setRemoving(selected)}>
                Remove Link
              </Button>
            </div>
          )}
          <div className="flex h-[520px] min-h-0">
          <div className="min-w-0 flex-1 overflow-hidden rounded-xl">
            <RelationshipCanvas
              ariaLabel={`Hierarchy of ${entitlement.name}`}
              nodes={nodes}
              edges={canvasEdges}
              frameNodeId={entitlement.id}
              selectedEdgeId={selectedEdge}
              onEdgeClick={(id) => setSelectedEdge(id === selectedEdge ? null : id)}
              onBackgroundClick={() => setSelectedEdge(null)}
              onNodeClick={(id) => setPeekId(id === entitlement.id || id === peekId ? null : id)}
              allowFullscreen={false}
              nodeHeight={72}
              renderNode={(node, ctx) => {
                const p = placed.find((x) => x.entitlement.id === node.id);
                if (!p) return null;
                const subject = p.entitlement.id === entitlement.id;
                return (
                  <div
                    className={[
                      'group relative flex h-full flex-col justify-center rounded-lg border bg-surface transition-colors',
                      // Room for the half of a level toggle that sits inside the card.
                      nextOf.get(node.id)?.parents.length ? 'pl-5' : 'pl-3',
                      nextOf.get(node.id)?.children.length ? 'pr-4' : 'pr-2',
                      subject ? 'border-brand' : node.id === peekId || ctx.selected || ctx.hovered ? 'border-border-strong' : 'border-border',
                      ctx.dimmed ? 'opacity-40' : '',
                    ].join(' ')}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={p.entitlement.name} size="s" kind="entity" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-body-sm-medium text-text-primary" title={p.entitlement.name}>
                          {p.entitlement.name}
                        </div>
                        <div className="truncate text-caption text-text-secondary">
                          {subject ? 'This Entitlement' : peers.has(p.entitlement.id) && p.level === 0 ? 'Peer in a Loop' : entitlementMeta(p.entitlement.id, p.entitlement.name).type}
                        </div>
                      </div>
                      <Menu
                        ariaLabel={`Add link to ${p.entitlement.name}`}
                        items={addItemsFor(p.entitlement.id)}
                        trigger={
                          <button
                            type="button"
                            aria-label={`Add link to ${p.entitlement.name}`}
                            title="Add Link"
                            className="grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon opacity-0 transition-opacity hover:bg-surface-hover hover:text-text-primary focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle group-hover:opacity-100 aria-expanded:opacity-100 [@media(hover:none)]:opacity-100"
                          >
                            <AddOutlined sx={{ fontSize: 18 }} />
                          </button>
                        }
                      />
                    </div>
                    {(['parents', 'children'] as Side[]).map((side) => {
                      const count = nextOf.get(p.entitlement.id)?.[side].length ?? 0;
                      const key = `${p.entitlement.id}|${side}`;
                      return count > 0 ? (
                        <LevelToggle key={side} count={count} side={side} name={p.entitlement.name} open={expanded.has(key)} onToggle={() => toggle(key)} />
                      ) : null;
                    })}
                  </div>
                );
              }}
            />
          </div>
            <PeekSlot open={peekId !== null}>
              {peekId && ents.get(peekId) && <EntitlementPeekPanel entitlement={ents.get(peekId)!} onClose={() => setPeekId(null)} />}
            </PeekSlot>
          </div>
          <GraphLegend />
        </>
      ) : listing ? (
        <>
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
            <div className="w-full max-w-sm">
              <Input
                placeholder="Search by name e.g. Data Cloud Admin"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                aria-label="Search linked entitlements"
              />
            </div>
            {addLinkMenu}
          </div>
          {/* A row opens the entitlement beside the table; its page is one step on, from the peek or the row's info action. */}
          <div className="flex min-h-0 flex-1">
            <div className="min-h-0 min-w-0 flex-1">
              <DataTable
                layout="fixed"
                fillHeight
                columns={columns}
                rows={listRows}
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
      ) : null}

      <AddLinksDrawer
        subject={(adding && ents.get(adding.fromId)) || null}
        action={adding?.action ?? null}
        onClose={() => setAdding(null)}
        onAdded={(count, action) => {
          if (adding) setExpanded((s) => new Set(s).add(`${adding.fromId}|${action === 'parent' ? 'parents' : 'children'}`));
          setAdding(null);
          changed();
          toast.success(`${count} ${count === 1 ? 'entitlement' : 'entitlements'} ${ADD_ACTIONS[action].added}.`);
        }}
      />

      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        tone="danger"
        title="Remove Link?"
        confirmLabel="Remove Link"
        onConfirm={() => {
          if (!removing) return;
          removeLink(removing.id);
          setRemoving(null);
          setSelectedEdge(null);
          changed();
          toast.success('Link removed.');
        }}
      >
        {removing && (
          <>
            {ents.get(removing.parentId)?.name} will no longer {LINK_LABEL[removing.kind].toLowerCase().replace('gives', 'give')} {ents.get(removing.childId)?.name}.
            {removing.kind === 'gives' ? ' Accounts that got it only through this link lose it from their effective access.' : ''}
          </>
        )}
      </Dialog>
    </div>
  );
}

/**
 * The count on a card's outer edge — right for children, left for parents — of the entitlements one
 * level further out. Selecting it opens that level; selecting it again closes it.
 */
type Side = 'children' | 'parents';

/** The graph's key: each mark drawn as it appears on the canvas, beside what it means. */
function GraphLegend() {
  const line = (dashed: boolean) => (
    <svg width="28" height="8" aria-hidden className="shrink-0">
      <line x1="0" y1="4" x2="28" y2="4" stroke="var(--ds-color-border-strong)" strokeWidth="1.5" strokeDasharray={dashed ? '4 4' : undefined} />
    </svg>
  );
  const mark = (content: React.ReactNode, round: boolean) => (
    <span
      aria-hidden
      className={[
        'grid h-5 min-w-5 shrink-0 place-items-center border border-border-strong bg-surface text-caption-medium text-text-primary',
        round ? 'rounded-pill px-1' : 'rounded-sm',
      ].join(' ')}
    >
      {content}
    </span>
  );
  const items: [React.ReactNode, string][] = [
    [line(false), 'Gives access'],
    [line(true), 'Check: requires or held together'],
    [mark('3', true), 'Opens the next level'],
    [mark(<AddOutlined sx={{ fontSize: 14 }} />, false), 'On hover: add a link from it'],
  ];
  return (
    <ul aria-label="Graph key" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-caption text-text-secondary">
      {items.map(([m, label]) => (
        <li key={label} className="flex items-center gap-2">
          {m}
          {label}
        </li>
      ))}
    </ul>
  );
}

function LevelToggle({
  count,
  side,
  name,
  open,
  onToggle,
}: {
  count: number;
  side: Side;
  name: string;
  open: boolean;
  onToggle: () => void;
}) {
  const noun = side === 'children' ? (count === 1 ? 'child' : 'children') : count === 1 ? 'parent' : 'parents';
  const label = `${open ? 'Hide' : 'Show'} ${count} ${noun} of ${name}`;
  return (
    <button
      type="button"
      aria-expanded={open}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        onToggle();
      }}
      className={[
        'absolute top-1/2 grid h-6 min-w-6 -translate-y-1/2 place-items-center rounded-pill border px-1.5 text-caption-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        // Centred on the card's edge, where its lines leave, so it reads as part of the card.
        side === 'children' ? 'left-full -translate-x-1/2' : 'right-full translate-x-1/2',
        open ? 'border-brand bg-brand text-brand-on' : 'border-border-strong bg-surface text-text-primary hover:bg-surface-hover',
      ].join(' ')}
    >
      {count}
    </button>
  );
}

type AddAction = 'child' | 'parent' | 'requirement' | 'together';

/** Stable, so the drawer's open-time reset does not rerun on every render. */
const NO_IDS: string[] = [];

/** The four ways to link from this entitlement; the action decides the link's kind and direction. */
const ADD_ACTIONS: Record<
  AddAction,
  {
    group: string;
    label: string;
    description: string;
    icon: React.ReactNode;
    kind: LinkKind;
    /** This entitlement is the link's parent; otherwise the picked one is. */
    subjectIsParent: boolean;
    title: string;
    subtitle: (name: string) => string;
    /** Completes "3 entitlements …" in the toast. */
    added: string;
  }
> = {
  child: {
    group: 'Access',
    label: 'Add Child',
    description: 'Gives access to it',
    icon: <ArrowForwardOutlined sx={{ fontSize: 18 }} />,
    kind: 'gives',
    subjectIsParent: true,
    title: 'Add Child Entitlements',
    subtitle: (n) => `Entitlements that ${n} gives access to. They show as effective access, not assigned.`,
    added: 'linked as children',
  },
  parent: {
    group: 'Access',
    label: 'Add Parent',
    description: 'Gets access from it',
    icon: <ArrowBackOutlined sx={{ fontSize: 18 }} />,
    kind: 'gives',
    subjectIsParent: false,
    title: 'Add Parent Entitlements',
    subtitle: (n) => `Entitlements that give access to ${n}.`,
    added: 'linked as parents',
  },
  requirement: {
    group: 'Prerequisites',
    label: 'Add Requirement',
    description: 'Requires it',
    icon: <RuleOutlined sx={{ fontSize: 18 }} />,
    kind: 'requires',
    subjectIsParent: true,
    title: 'Add Required Entitlements',
    subtitle: (n) => `${n} can only be held while these are. Assigning it without them is flagged.`,
    added: 'added as requirements',
  },
  together: {
    group: 'Prerequisites',
    label: 'Add Held-Together Link',
    description: 'Must be held together with it',
    icon: <LinkOutlined sx={{ fontSize: 18 }} />,
    kind: 'together',
    subjectIsParent: true,
    title: 'Add Held-Together Entitlements',
    subtitle: (n) => `Assigned and revoked as a pair with ${n}. Holding one alone is flagged.`,
    added: 'linked to be held together',
  },
};

/**
 * Picks entitlements of the same application to link one way. Only the ones that can be linked
 * that way are offered: already-linked and contradicting pairs are left out.
 */
function AddLinksDrawer({
  subject: openSubject,
  action,
  onClose,
  onAdded,
}: {
  subject: EntitlementRow | null;
  action: AddAction | null;
  onClose: () => void;
  onAdded: (count: number, action: AddAction) => void;
}) {
  // Holds the last action and subject while the drawer animates closed, so its content does not change.
  const [shown, setShown] = React.useState<AddAction>(action ?? 'child');
  const [held, setHeld] = React.useState<EntitlementRow | null>(openSubject);
  React.useEffect(() => {
    if (action) setShown(action);
    if (openSubject) setHeld(openSubject);
  }, [action, openSubject]);
  const subject = openSubject ?? held;
  const meta = ADD_ACTIONS[shown];
  const subjectId = subject?.id ?? '';
  const ends = (otherId: string) => (meta.subjectIsParent ? [subjectId, otherId] : [otherId, subjectId]) as [string, string];

  const rows = React.useMemo<TableSelectRow[]>(() => {
    if (!action || !subject) return [];
    return listEntitlementRows()
      .filter((e) => e.applicationId === subject.applicationId && e.id !== subject.id && !linkProblem(...ends(e.id), meta.kind))
      .map((e) => ({ id: e.id, name: e.name, description: e.description, risk: e.risk, data: { type: entitlementMeta(e.id, e.name).type } }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action, subject, shown]);
  const loops = React.useMemo(() => new Set(rows.filter((r) => linkWarning(...ends(r.id), meta.kind)).map((r) => r.id)), [rows]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!subject) return null;
  return (
    <TableSelectDrawer
      open={action !== null}
      onClose={onClose}
      icon={<AccountTreeOutlined />}
      title={meta.title}
      subtitle={meta.subtitle(subject.name)}
      nameHeader="Entitlement"
      descriptionPlacement="below-name"
      entity="entitlement"
      rows={rows}
      selectedIds={NO_IDS}
      showRisk
      extraColumns={[{ id: 'type', header: 'Type', width: 160 }]}
      nameAdornment={(r) =>
        loops.has(r.id) ? (
          <Tooltip title="It already gives access to this entitlement, so the two will grant each other and show as peers.">
            <span className="ml-2 inline-flex">
              <StatusChip intent="warning" label="Makes a Loop" />
            </span>
          </Tooltip>
        ) : null
      }
      confirmLabel="Add Links"
      onApply={(ids) => {
        for (const id of ids) addLink(...ends(id), meta.kind);
        onAdded(ids.length, shown);
      }}
      emptyIcon={<AccountTreeOutlined />}
      emptyTitle="No Entitlements to Link"
      emptyMessage={`${subject.applicationName} has no other entitlements that can be linked to ${subject.name} this way.`}
    />
  );
}
