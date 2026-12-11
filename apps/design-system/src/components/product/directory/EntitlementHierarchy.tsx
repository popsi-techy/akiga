'use client';

/**
 * An entitlement's Hierarchy tab: its parent and child entitlements, of the same application.
 * Holders of a parent inherit its children. Prerequisites and paired entitlements are not nesting,
 * so they live on the Dependencies tab (`EntitlementDependencies`).
 *
 * `view="list"` sits under Linked Entitlements › Parents or › Children (`side`). Each row's Path is
 * Direct, or the entitlements in between for an indirect one. `view="graph"` opens in the Relationship Graph modal and
 * reads left to right: parents on the left, this entitlement in the middle, children on the right;
 * with `withDependencies` it also draws prerequisites and pairs, as dashed lines.
 *
 * The graph is view-only: it explores and explains links (click a line to read it) but changes
 * nothing. Links are added and removed in the list.
 *
 * Add Child (with Add Parent on its caret) opens a table of
 * the same application's entitlements that can be nested that way. A direct link is removed from
 * the list, or by selecting its line in the graph. Links never cross applications and never
 * duplicate (see `entitlement-links`).
 *
 * Circular nesting (A is a parent of B, B a parent of A) is not a parent and a child: each grants
 * the other. Every member sits in the same column, joined by one line labelled "Circular", is
 * marked Circular in the list, and a warning above the graph names it.
 */
import * as React from 'react';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import ArrowBackOutlined from '@mui/icons-material/ArrowBackOutlined';
import ArrowForwardOutlined from '@mui/icons-material/ArrowForwardOutlined';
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
  PeekSlot,
  RelationshipCanvas,
  RowActions,
  StatusChip,
  Tooltip,
  useToast,
  type CanvasEdge,
  type CanvasNode,
  type Column,
} from '@ds/components';
import { TableSelectDrawer, type TableSelectRow } from '@/components/product/automation/TableSelectDrawer';
import { listEntitlementRows, type EntitlementRow } from '@/data/directory';
import {
  LINK_LABEL,
  addLink,
  linkProblem,
  linkWarning,
  listLinks,
  loopGroupOf,
  removeLink,
  prerequisiteGaps,
  prerequisiteGapsOnRemove,
  isRedundantPrerequisite,
  type PrerequisiteGap,
  type EntitlementLink,
  type LinkKind,
} from '@/data/entitlement-links';
import { formatDateTime } from '@/lib/datetime';
import { entitlementMeta } from './appResources';
import { ViaPath } from './AccountEntitlementTree';
import { addAccountEntitlements } from '@/data/app-accounts-store';
import { PrerequisiteBackfillModal } from './PrerequisiteBackfillModal';
import { EntitlementTip } from './EntitlementTip';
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

export function EntitlementHierarchy({
  entitlement,
  view,
  side = 'children',
  withDependencies = false,
  onChanged,
  focusPath,
  onShowPath,
}: {
  entitlement: EntitlementRow;
  view: 'list' | 'graph';
  /**
   * List only: the parents (whose holders inherit this one), the children (that its holders
   * inherit), or the circular peers (each a parent of the other). A peer is in neither of the first two.
   */
  side?: 'parents' | 'children' | 'circular';
  /** Graph only: also draw prerequisites and pairs, dashed. */
  withDependencies?: boolean;
  onChanged?: () => void;
  /**
   * Graph only: open on just this chain, subject first (e.g. subject › Sales User › CPQ User).
   * Opening any count, or Reset View, returns to the ordinary progressive graph.
   */
  focusPath?: string[];
  /** List only: an eye beside an indirect link opens the graph on that chain. */
  onShowPath?: (path: string[]) => void;
}) {
  const toast = useToast();
  const [version, setVersion] = React.useState(0);
  const [query, setQuery] = React.useState('');
  // The action, and the entitlement it links from: this one, or a card picked in the graph.
  const [adding, setAdding] = React.useState<{ action: AddAction; fromId: string } | null>(null);
  const [removing, setRemoving] = React.useState<EntitlementLink | null>(null);
  // Removing a parent link that takes a prerequisite away from app accounts: they must be assigned it first.
  const [backfill, setBackfill] = React.useState<{ link: EntitlementLink; gaps: PrerequisiteGap[] } | null>(null);
  const askRemove = (l: EntitlementLink) => {
    const gaps = l.kind === 'gives' ? prerequisiteGapsOnRemove(l.id) : [];
    if (gaps.length) setBackfill({ link: l, gaps });
    else setRemoving(l);
  };
  const [selectedEdge, setSelectedEdge] = React.useState<string | null>(null);
  // An entitlement selected in the graph opens beside it, so the hierarchy stays in view.
  const [peekId, setPeekId] = React.useState<string | null>(null);

  const ents = React.useMemo(() => new Map(listEntitlementRows().map((e) => [e.id, e])), []);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  // Only parent -> child links are nesting; prerequisites and pairs are on the Dependencies list,
  // and join the graph only when it is asked to show everything.
  const links = React.useMemo(() => listLinks().filter((l) => withDependencies || l.kind === 'gives'), [version, withDependencies]);
  // The columns and the counts are the hierarchy only: what holders inherit. A prerequisite or a
  // pair grants nothing, so it never takes a level; it opens from its own marker on a card, into a
  // Dependencies column of its own (below).
  const gives = React.useMemo(() => links.filter((l) => l.kind === 'gives'), [links]);
  const depLinks = React.useMemo(() => links.filter((l) => l.kind !== 'gives'), [links]);
  const { placed, edges, loops } = React.useMemo(() => walk(entitlement, gives, ents), [entitlement, gives, ents]);
  // Open sides in the graph, keyed `id|children` or `id|parents`. It opens progressively: only this
  // entitlement's column (with any circular peers), and each count opens the next level. Reset View
  // closes them all again.
  const [expanded, setExpanded] = React.useState<ReadonlySet<string>>(new Set());
  const [pathOnly, setPathOnly] = React.useState(Boolean(focusPath?.length));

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

  // A different entitlement starts closed again.
  React.useEffect(() => setExpanded(new Set()), [entitlement.id]);

  // What the graph shows: the subject's column, then the next level of every open side. Closing a
  // side hides what only it led to.
  const visible = React.useMemo(() => {
    if (pathOnly && focusPath?.length) return new Set(focusPath.filter((id) => placed.some((p) => p.entitlement.id === id)));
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
  }, [placed, nextOf, expanded, pathOnly, focusPath]);
  const graphPlaced = placed.filter((p) => visible.has(p.entitlement.id));
  const graphEdges = edges.filter((l) => visible.has(l.parentId) && visible.has(l.childId));

  /**
   * Dependencies. A card's marker counts its prerequisites, what requires it and its pairs that are
   * not in the hierarchy; opening it adds them to the Dependencies column. A dependency between two
   * cards already in the hierarchy is drawn whenever both are on screen.
   */
  const inHierarchy = React.useMemo(() => new Set(placed.map((p) => p.entitlement.id)), [placed]);
  const depsOf = React.useMemo(() => {
    const out = new Map<string, EntitlementLink[]>();
    for (const l of depLinks) {
      for (const [own, other] of [[l.parentId, l.childId], [l.childId, l.parentId]] as const) {
        if (!inHierarchy.has(own) || inHierarchy.has(other)) continue;
        out.set(own, [...(out.get(own) ?? []), l]);
      }
    }
    return out;
  }, [depLinks, inHierarchy]);
  const satellites = new Set<string>();
  for (const id of visible) {
    if (!expanded.has(`${id}|deps`)) continue;
    for (const l of depsOf.get(id) ?? []) satellites.add(l.parentId === id ? l.childId : l.parentId);
  }
  const onScreen = (id: string) => visible.has(id) || satellites.has(id);
  const depEdges = depLinks.filter((l) => onScreen(l.parentId) && onScreen(l.childId) && (visible.has(l.parentId) || visible.has(l.childId)));
  // Leaving the path view keeps the chain open: each step's side is opened, then the count acts.
  const pathExpansions = (): Set<string> => {
    const out = new Set<string>();
    const path = focusPath ?? [];
    const levelOf = new Map(placed.map((p) => [p.entitlement.id, p.level]));
    for (let i = 0; i < path.length - 1; i++) {
      const next = levelOf.get(path[i + 1]) ?? 0;
      out.add(`${path[i]}|${next < 0 ? 'parents' : 'children'}`);
    }
    return out;
  };
  const toggle = (id: string) =>
    setExpanded((s) => {
      const base = pathOnly ? pathExpansions() : s;
      if (pathOnly) setPathOnly(false);
      const next = new Set(base);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  const levels = [...new Set(graphPlaced.map((p) => p.level))].sort((a, b) => a - b);
  const minLevel = levels[0] ?? 0;
  const depColumn = (levels[levels.length - 1] ?? 0) - minLevel + 1;
  const nodes: CanvasNode[] = [
    ...graphPlaced.map((p) => ({ id: p.entitlement.id, column: p.level - minLevel })),
    ...[...satellites].map((id) => ({ id, column: depColumn })),
  ];
  // Headings only when the Dependencies column is open, so it never reads as one more level of children.
  const columnLabels = satellites.size
    ? Array.from({ length: depColumn + 1 }, (_, c) => (c === depColumn ? 'Dependencies' : c === -minLevel ? 'This Entitlement' : c < -minLevel ? 'Parents' : 'Children'))
    : undefined;
  /** A dependency's label read from the card it hangs off: Requires, Required For or Paired With. */
  const depLabel = (l: EntitlementLink, from: string) => (l.kind === 'together' ? 'Paired With' : l.parentId === from ? 'Requires' : 'Required For');
  const canvasEdges: CanvasEdge[] = graphEdges
    // A pair that grants each other is one line, not two lobes: the reverse link is dropped.
    .filter((l) => !(isMutual(l, graphEdges) && l.parentId > l.childId))
    .map((l) => {
      const mutual = isMutual(l, graphEdges);
      return {
        id: l.id,
        source: l.parentId,
        target: l.childId,
        // Read from the card the line points to: the target is the source's child.
        label: mutual ? 'Circular' : l.kind === 'gives' ? 'Child' : LINK_LABEL[l.kind],
        directed: !mutual,
        // A check, not a grant: drawn dashed so the lines that pass access on read as the solid ones.
        inactive: l.kind !== 'gives',
        // Parent to child is the common line, so its label waits for hover; dependencies and circular nesting are labelled at rest.
        quiet: l.kind === 'gives' && !mutual,
      };
    })
    .concat(
      depEdges.map((l) => {
        // Drawn from the card in the hierarchy to its dependency, so every dashed line runs to the right.
        const from = satellites.has(l.parentId) && !satellites.has(l.childId) ? l.childId : l.parentId;
        const to = from === l.parentId ? l.childId : l.parentId;
        return { id: l.id, source: from, target: to, label: depLabel(l, from), inactive: true, quiet: false, directed: l.kind !== 'together' };
      }),
    );
  const selected = [...edges, ...depLinks].find((l) => l.id === selectedEdge) ?? null;
  const peers = new Set(loops.flat());
  const others = placed.filter((p) => p.entitlement.id !== entitlement.id).sort((a, b) => a.level - b.level || a.entitlement.name.localeCompare(b.entitlement.name));
  const byId = new Map(placed.map((p) => [p.entitlement.id, p]));
  /**
   * The entitlements between this one and an indirect parent or child, in reading order: for a
   * child, from this entitlement out; for a parent, from that parent in. Empty for a direct link.
   */
  const throughOf = (p: Placed): EntitlementRow[] => {
    const chain: EntitlementRow[] = [];
    let cur = p;
    for (let guard = 0; cur.link && Math.abs(cur.level) > 1 && guard < 50; guard++) {
      const prev = byId.get(cur.level > 0 ? cur.link.parentId : cur.link.childId);
      if (!prev) break;
      if (cur.level > 0) chain.unshift(prev.entitlement);
      else chain.push(prev.entitlement);
      cur = prev;
    }
    return chain;
  };

  const sideAction: AddAction = side === 'parents' ? 'parent' : 'child';
  const circularSide = side === 'circular';
  const addButton = (
    <Button startIcon={<AddOutlined />} onClick={() => setAdding({ action: sideAction, fromId: entitlement.id })}>
      {ADD_ACTIONS[sideAction].label}
    </Button>
  );
  // Circular peers sit at level 0 and are their own category: they are each a parent of the other,
  // so listing them as a parent and a child counted one relationship twice.
  const sideRows = others.filter((p) => (circularSide ? p.level === 0 : side === 'parents' ? p.level < 0 : p.level > 0));
  /**
   * The link straight between this entitlement and a row, in this side's direction; none for an
   * indirect row. For a circular peer, the link that makes the peer a parent of this one: removing
   * it breaks the loop and keeps this one a parent of the peer.
   */
  const directLink = (id: string) =>
    circularSide
      ? (links.find((l) => l.kind === 'gives' && l.parentId === id && l.childId === entitlement.id) ??
        links.find((l) => l.kind === 'gives' && l.parentId === entitlement.id && l.childId === id))
      : links.find((l) => (side === 'parents' ? l.parentId === id && l.childId === entitlement.id : l.parentId === entitlement.id && l.childId === id));
  const noun = side === 'parents' ? 'Parent' : 'Child';
  // From the list it is this side's parent or child; from the graph, a line between any two.
  const removeVerb = circularSide ? 'Break Loop' : view === 'list' ? `Remove ${noun}` : 'Remove Link';
  // The members of this entitlement's circle, and the prerequisites between them: those have no effect while it stands.
  const circle = new Set(loopGroupOf(entitlement.id, links));
  const redundant = circularSide ? listLinks().filter((l) => circle.has(l.parentId) && circle.has(l.childId) && isRedundantPrerequisite(l)) : [];
  const empty = view === 'graph' ? others.length === 0 : sideRows.length === 0;
  const listing = view === 'list' && !empty;

  const q = query.trim().toLowerCase();
  const listRows = sideRows.filter((p) => !q || p.entitlement.name.toLowerCase().includes(q)).map((p) => ({ ...p, id: p.entitlement.id }));

  const columns: Column<Placed & { id: string }>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      width: '38%',
      sortable: true,
      value: (r) => r.entitlement.name,
      render: (r) => (
        <span className="flex min-w-0 items-center gap-2.5">
          <Avatar name={r.entitlement.name} size="s" kind="entity" />
          <span className="min-w-0 truncate text-body-sm-strong text-text-primary">{r.entitlement.name}</span>
        </span>
      ),
    },
    {
      id: 'through',
      // One line at any depth: the full chain is on the path's hover card.
      // Same words as the account side's Linked Through: "Direct Child", or "Via A › B" with the whole chain on ⓘ.
      header: circularSide ? 'Circular Link' : 'Linked Through',
      width: '30%',
      value: (r) => throughOf(r).map((e) => e.name).join(' '),
      render: (r) => {
        if (circularSide) {
          // The loop, read from this entitlement: straight with the peer, or through the others in it.
          const mutual =
            links.some((l) => l.kind === 'gives' && l.parentId === r.entitlement.id && l.childId === entitlement.id) &&
            links.some((l) => l.kind === 'gives' && l.parentId === entitlement.id && l.childId === r.entitlement.id);
          const between = [...circle].filter((m) => m !== entitlement.id && m !== r.entitlement.id).map((m) => ents.get(m)?.name ?? m);
          return mutual ? (
            <span className="text-text-secondary">Each a parent of the other</span>
          ) : (
            <span className="block truncate text-text-secondary" title={`Through ${between.join(', ')}`}>
              Through {between.join(', ')}
            </span>
          );
        }
        const chain = throughOf(r);
        if (!chain.length) return <span className="text-text-secondary">Direct {noun}</span>;
        // Parent first, whichever side this is: for a child, this entitlement starts the chain; for a parent, it ends it.
        const [top, bottom] = side === 'parents' ? [r.entitlement, entitlement] : [entitlement, r.entitlement];
        return (
          <span className="flex min-w-0 items-center gap-1.5">
            <ViaPath via={chain} size="body" from={top} to={bottom} relation={side === 'parents' ? 'parent' : 'child'} />
            {onShowPath ? (
              <Tooltip title="View Path in Graph">
                <button
                  type="button"
                  aria-label={`View path to ${r.entitlement.name} in graph`}
                  onClick={(e) => {
                    e.stopPropagation();
                    // Subject first, then each step out to this entitlement.
                    const ids = [top, ...chain, bottom].map((x) => x.id);
                    onShowPath(side === 'parents' ? ids.reverse() : ids);
                  }}
                  className="inline-flex shrink-0 rounded-xs text-icon-subtle transition-colors hover:text-icon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  <VisibilityOutlined sx={{ fontSize: 16 }} aria-hidden />
                </button>
              </Tooltip>
            ) : null}
          </span>
        );
      },
    },
    { id: 'on', header: 'Linked On', width: 184, sortable: true, value: (r) => r.link?.createdAt ?? '', render: (r) => (r.link ? formatDateTime(r.link.createdAt) : '—') },
    {
      id: 'actions',
      header: 'Actions',
      width: 96,
      align: 'right',
      // Only a direct link is removed here; an indirect one belongs to the entitlement in between.
      render: (r) => {
        const l = directLink(r.entitlement.id);
        return l ? (
          <RowActions
            onRemove={() => askRemove(l)}
            removeLabel={circularSide ? `Break loop with ${r.entitlement.name}` : `Remove ${noun.toLowerCase()} ${r.entitlement.name}`}
            removeTooltip={circularSide ? 'Break Loop' : `Remove ${noun}`}
          />
        ) : null;
      },
    },
  ];

  return (
    <div className="flex h-full min-h-0 flex-1 flex-col gap-4">
      {empty ? (
        <div className="grid h-full place-items-center">
          <EmptyState
            size="md"
            icon={<AccountTreeOutlined />}
            title={view === 'graph' ? 'No Linked Entitlements' : circularSide ? 'No Circular Links' : side === 'parents' ? 'No Parents' : 'No Children'}
            description={
              view === 'graph'
                ? `Link ${entitlement.name} to other entitlements of ${entitlement.applicationName} to see them here.`
                : circularSide
                  ? `Entitlements that are each a parent of ${entitlement.name} and its child appear here.`
                  : side === 'parents'
                  ? `Entitlements whose holders inherit ${entitlement.name} appear here.`
                  : `Entitlements that holders of ${entitlement.name} inherit appear here.`
            }
            action={view === 'list' && side === 'children' ? addButton : undefined}
          />
        </div>
      ) : view === 'graph' ? (
        <>
          {loops.map((g) => (
            <InfoBanner
              key={g.join()}
              tone="warning"
              title="Circular Link"
              description={`${g.map((id) => ents.get(id)?.name ?? id).join(' and ')} are each a parent of the other, so holding any of them gives all of them. They are shown side by side. Remove one of the links if this is not intended.`}
            />
          ))}
          {selected && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border bg-subtle px-4 py-2.5">
              <p className="min-w-0 text-body-sm text-text-primary">
                <span className="text-body-sm-medium">{ents.get(selected.parentId)?.name}</span>{' '}
                {isMutual(selected, links) ? 'and' : selected.kind === 'gives' ? 'is a parent of' : LINK_LABEL[selected.kind].toLowerCase()}{' '}
                <span className="text-body-sm-medium">{ents.get(selected.childId)?.name}</span>
                {isMutual(selected, links) && ' are each a parent of the other'}
                <span className="text-text-secondary"> · Linked {formatDateTime(selected.createdAt)}</span>
              </p>
            </div>
          )}
          <div className="flex min-h-0 flex-1">
          <div className="min-w-0 flex-1 overflow-hidden rounded-xl">
            <RelationshipCanvas
              ariaLabel={`Hierarchy of ${entitlement.name}`}
              nodes={nodes}
              edges={canvasEdges}
              frameNodeId={entitlement.id}
              columnLabels={columnLabels}
              selectedEdgeId={selectedEdge}
              onEdgeClick={(id) => setSelectedEdge(id === selectedEdge ? null : id)}
              onBackgroundClick={() => setSelectedEdge(null)}
              onReset={() => {
                setPathOnly(false);
                setExpanded(new Set());
                setSelectedEdge(null);
              }}
              allowFullscreen={false}
              nodeHeight={72}
              renderNode={(node, ctx) => {
                const satellite = satellites.has(node.id) && ents.get(node.id);
                const p = placed.find((x) => x.entitlement.id === node.id) ?? (satellite ? { entitlement: satellite, level: NaN } : undefined);
                if (!p) return null;
                const subject = p.entitlement.id === entitlement.id;
                const deps = depsOf.get(node.id) ?? [];
                return (
                  <div
                    className={[
                      'group relative flex h-full flex-col justify-center rounded-lg border bg-surface transition-colors',
                      // Room for the half of a level toggle that sits inside the card.
                      nextOf.get(node.id)?.parents.length ? 'pl-5' : 'pl-3',
                      nextOf.get(node.id)?.children.length ? 'pr-4' : 'pr-2',
                      subject ? 'border-brand' : ctx.selected || ctx.hovered ? 'border-border-strong' : 'border-border',
                      ctx.dimmed ? 'opacity-40' : '',
                    ].join(' ')}
                  >
                    <div className="flex min-w-0 items-center gap-2.5">
                      <Avatar name={p.entitlement.name} size="s" kind="entity" />
                      <div className="min-w-0 flex-1">
                        {/* Details on hover, beside the name: the canvas keeps its full width, no side panel. */}
                        <div className="flex min-w-0 items-center gap-1">
                          <span className="truncate text-body-sm-medium text-text-primary" title={p.entitlement.name}>
                            {p.entitlement.name}
                          </span>
                          {subject ? null : <EntitlementTip entitlement={p.entitlement} />}
                        </div>
                        <div className="truncate text-caption text-text-secondary">
                          {subject ? 'This Entitlement' : peers.has(p.entitlement.id) && p.level === 0 ? 'Circular' : entitlementMeta(p.entitlement.id, p.entitlement.name).type}
                        </div>
                      </div>
                    </div>
                    {(['parents', 'children'] as Side[]).map((side) => {
                      const count = nextOf.get(p.entitlement.id)?.[side].length ?? 0;
                      const key = `${p.entitlement.id}|${side}`;
                      return count > 0 ? (
                        <LevelToggle
                          key={side}
                          count={count}
                          side={side}
                          name={p.entitlement.name}
                          open={expanded.has(key)}
                          tooMany={count > MAX_DRAWN}
                          onToggle={() => toggle(key)}
                        />
                      ) : null;
                    })}
                    {deps.length > 0 && (
                      <DependencyToggle
                        count={deps.length}
                        name={p.entitlement.name}
                        open={expanded.has(`${node.id}|deps`)}
                        onToggle={() => toggle(`${node.id}|deps`)}
                      />
                    )}
                  </div>
                );
              }}
            />
          </div>
          </div>
          <GraphLegend withDependencies={withDependencies} />
        </>
      ) : listing ? (
        <>
          {circularSide && (
            <InfoBanner
              tone="warning"
              title="Circular Link"
              description={`Holding any of ${listNames([...circle].map((m) => ents.get(m)?.name ?? m))} gives all of them. Break Loop removes one link, so access flows one way again.`}
            />
          )}
          {redundant.map((l) => (
            <InfoBanner
              key={l.id}
              tone="warning"
              title="Prerequisite Has No Effect"
              description={`${ents.get(l.parentId)?.name} requires ${ents.get(l.childId)?.name}, but holding one always gives the other while they are in this circular link. It applies again once the loop is broken.`}
            />
          ))}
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
            {/* Only children are added here; a parent is linked from its own page with Add Child. */}
            {side === 'children' && addButton}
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
        onAdded={(count, action, note) => {
          if (adding) setExpanded((s) => new Set(s).add(`${adding.fromId}|${action === 'parent' ? 'parents' : 'children'}`));
          setAdding(null);
          changed();
          toast.success(`${count} ${count === 1 ? 'entitlement' : 'entitlements'} ${ADD_ACTIONS[action].added}.${note ? ` ${note}` : ''}`);
        }}
      />

      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        tone="danger"
        title={`${removeVerb}?`}
        confirmLabel={removeVerb}
        onConfirm={() => {
          if (!removing) return;
          removeLink(removing.id);
          setRemoving(null);
          setSelectedEdge(null);
          changed();
          toast.success(circularSide ? 'Loop broken.' : view === 'list' ? `${noun} removed.` : 'Link removed.');
        }}
      >
        {removing &&
          (removing.kind === 'gives' && isMutual(removing, links)
            ? `${ents.get(removing.parentId)?.name} will no longer be a parent of ${ents.get(removing.childId)?.name}, so the two stop giving each other. ${ents.get(removing.childId)?.name} stays a parent of ${ents.get(removing.parentId)?.name}.`
            : removing.kind === 'gives'
            ? `${ents.get(removing.childId)?.name} will no longer be a child of ${ents.get(removing.parentId)?.name}. App accounts that inherited it only through this link lose it from their effective access.`
            : removing.kind === 'requires'
              ? `${ents.get(removing.parentId)?.name} will no longer require ${ents.get(removing.childId)?.name}.`
              : `${ents.get(removing.parentId)?.name} and ${ents.get(removing.childId)?.name} will no longer be paired.`)}
      </Dialog>
      <PrerequisiteBackfillModal
        entitlement={entitlement}
        prerequisites={[]}
        gaps={backfill?.gaps ?? null}
        removal={{ what: circularSide ? 'Breaking this loop' : 'Removing this link', confirmLabel: circularSide ? 'Break Loop' : 'Remove' }}
        onCancel={() => setBackfill(null)}
        onConfirm={() => {
          if (!backfill) return;
          for (const g of backfill.gaps) addAccountEntitlements(g.account.id, g.missing.map((m) => m.id));
          removeLink(backfill.link.id);
          const n = backfill.gaps.length;
          setBackfill(null);
          setSelectedEdge(null);
          changed();
          toast.success(`${circularSide ? 'Loop broken' : 'Link removed'}. Prerequisites assigned to ${n} app ${n === 1 ? 'account' : 'accounts'}.`);
        }}
      />
    </div>
  );
}

/**
 * The count on a card's outer edge — right for children, left for parents — of the entitlements one
 * level further out. Selecting it opens that level; selecting it again closes it.
 */
type Side = 'children' | 'parents';

/** The graph's key: each mark drawn as it appears on the canvas, beside what it means. */
function GraphLegend({ withDependencies }: { withDependencies: boolean }) {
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
    [line(false), 'Parent to child: holders of the parent inherit the child'],
    ...(withDependencies ? ([[line(true), 'Dependency: requires or paired with']] as [React.ReactNode, string][]) : []),
    [mark('3', true), 'Opens the next level'],
    ...(withDependencies
      ? ([[<span key="d" aria-hidden className="inline-flex h-5 shrink-0 items-center gap-0.5 rounded-pill border border-dashed border-border-strong bg-surface px-1.5 text-caption-medium text-text-primary"><LinkOutlined sx={{ fontSize: 12 }} />2</span>, 'Opens its prerequisites and pairs']] as [React.ReactNode, string][])
      : []),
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

/**
 * A level wider than this is not drawn: past a couple of dozen cards a column is a wall, not a
 * picture. Its count stays on the card, and the list (Linked Entitlements › Children or Parents)
 * is where it is read.
 */
export const MAX_DRAWN = 25;

/**
 * A card's prerequisites, what requires it and its pairs, on the card's bottom edge: dashed like
 * their lines, and apart from the side counts, because they grant nothing and are not a level.
 */
function DependencyToggle({ count, name, open, onToggle }: { count: number; name: string; open: boolean; onToggle: () => void }) {
  const label = `${open ? 'Hide' : 'Show'} ${count} ${count === 1 ? 'dependency' : 'dependencies'} of ${name}`;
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
        'absolute left-1/2 top-full inline-flex h-5 -translate-x-1/2 -translate-y-1/2 items-center gap-0.5 rounded-pill border border-dashed px-1.5 text-caption-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        open ? 'border-brand bg-brand-subtle text-brand' : 'border-border-strong bg-surface text-text-primary hover:bg-surface-hover',
      ].join(' ')}
    >
      <LinkOutlined sx={{ fontSize: 12 }} />
      {count}
    </button>
  );
}

export function LevelToggle({
  count,
  side,
  name,
  open,
  tooMany = false,
  onToggle,
}: {
  count: number;
  side: Side;
  name: string;
  open: boolean;
  /** Too many to draw: the count shows, and says where to read them instead. */
  tooMany?: boolean;
  onToggle: () => void;
}) {
  const noun = side === 'children' ? (count === 1 ? 'child' : 'children') : count === 1 ? 'parent' : 'parents';
  const label = tooMany
    ? `${count.toLocaleString('en-US')} ${noun} of ${name} are too many to draw. See Linked Entitlements, ${side === 'children' ? 'Children' : 'Parents'}.`
    : `${open ? 'Hide' : 'Show'} ${count} ${noun} of ${name}`;
  return (
    <button
      type="button"
      aria-expanded={tooMany ? undefined : open}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        if (!tooMany) onToggle();
      }}
      className={[
        'absolute top-1/2 grid h-6 min-w-6 -translate-y-1/2 place-items-center rounded-pill border px-1.5 text-caption-medium tabular-nums transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        // Centred on the card's edge, where its lines leave, so it reads as part of the card.
        side === 'children' ? 'left-full -translate-x-1/2' : 'right-full translate-x-1/2',
        tooMany
          ? 'cursor-help border-dashed border-border-strong bg-surface text-text-secondary'
          : open
            ? 'border-brand bg-brand text-brand-on'
            : 'border-border-strong bg-surface text-text-primary hover:bg-surface-hover',
      ].join(' ')}
    >
      {count.toLocaleString('en-US')}
    </button>
  );
}

export type AddAction = 'child' | 'parent' | 'requirement' | 'together';

/** The ways to nest on this tab; the other two are on the Dependencies tab. */

/** Stable, so the drawer's open-time reset does not rerun on every render. */
const NO_IDS: string[] = [];

/** The four ways to link from an entitlement; the action decides the link's kind and direction. */
export const ADD_ACTIONS: Record<
  AddAction,
  {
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
    label: 'Add Child',
    description: 'Holders of this entitlement inherit it',
    icon: <ArrowForwardOutlined sx={{ fontSize: 18 }} />,
    kind: 'gives',
    subjectIsParent: true,
    title: 'Add Children',
    subtitle: (n) => `Holders of ${n} inherit these. They show as Inherited, not Direct.`,
    added: 'added as children',
  },
  parent: {
    label: 'Add Parent',
    description: 'Holders of it inherit this entitlement',
    icon: <ArrowBackOutlined sx={{ fontSize: 18 }} />,
    kind: 'gives',
    subjectIsParent: false,
    title: 'Add Parents',
    subtitle: (n) => `Holders of these inherit ${n}.`,
    added: 'added as parents',
  },
  requirement: {
    label: 'Add Prerequisite',
    description: 'Must be assigned before this entitlement',
    icon: <RuleOutlined sx={{ fontSize: 18 }} />,
    kind: 'requires',
    subjectIsParent: true,
    title: 'Add Prerequisites',
    subtitle: (n) => `These must be assigned before ${n}. App accounts that already hold ${n} are assigned them too.`,
    added: 'added as prerequisites',
  },
  together: {
    label: 'Add Paired Entitlement',
    description: 'Assigned and revoked together with it',
    icon: <LinkOutlined sx={{ fontSize: 18 }} />,
    kind: 'together',
    subjectIsParent: true,
    title: 'Pair Entitlements',
    subtitle: (n) => `Assigned and revoked together with ${n}. Holding one without the other is flagged.`,
    added: 'paired',
  },
};

/**
 * Picks entitlements of the same application to link one way. Only the ones that can be linked
 * that way are offered: already-linked and contradicting pairs are left out.
 */
export function AddLinksDrawer({
  subject: openSubject,
  action,
  onClose,
  onAdded,
}: {
  subject: EntitlementRow | null;
  action: AddAction | null;
  onClose: () => void;
  /** `note` says what else happened, e.g. prerequisites assigned to app accounts that hold it. */
  onAdded: (count: number, action: AddAction, note?: string) => void;
}) {
  // Adding a prerequisite to an entitlement app accounts already hold: they must be assigned it,
  // so the links wait on the dialog that says which accounts get what.
  const [pending, setPending] = React.useState<{ ids: string[]; gaps: PrerequisiteGap[] } | null>(null);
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

  // Circle members are not offered as prerequisites (see linkProblem); the subtitle says why.
  const circlePeers = subject ? loopGroupOf(subject.id).filter((m) => m !== subject.id).map((m) => listEntitlementRows().find((e) => e.id === m)?.name ?? m) : [];
  if (!subject) return null;
  return (
    <>
    <PrerequisiteBackfillModal
      entitlement={subject}
      prerequisites={pending ? listEntitlementRows().filter((e) => pending.ids.includes(e.id)) : []}
      gaps={pending?.gaps ?? null}
      onCancel={() => setPending(null)}
      onConfirm={() => {
        if (!pending) return;
        for (const id of pending.ids) addLink(...ends(id), meta.kind);
        for (const g of pending.gaps) addAccountEntitlements(g.account.id, g.missing.map((m) => m.id));
        const n = pending.gaps.length;
        setPending(null);
        onAdded(pending.ids.length, shown, `Assigned to ${n} app ${n === 1 ? 'account' : 'accounts'} that hold ${subject.name}.`);
      }}
    />
    <TableSelectDrawer
      open={action !== null}
      onClose={onClose}
      icon={meta.kind === 'gives' ? <AccountTreeOutlined /> : <RuleOutlined />}
      title={meta.title}
      subtitle={
        meta.kind === 'requires' && circlePeers.length
          ? `${meta.subtitle(subject.name)} ${circlePeers.join(', ')} ${circlePeers.length === 1 ? 'is' : 'are'} left out: in a circular link with ${subject.name}, a prerequisite has no effect.`
          : meta.subtitle(subject.name)
      }
      nameHeader="Entitlement"
      descriptionPlacement="below-name"
      entity="entitlement"
      rows={rows}
      selectedIds={NO_IDS}
      showRisk
      extraColumns={[{ id: 'type', header: 'Type', width: 160 }]}
      nameAdornment={(r) =>
        loops.has(r.id) ? (
          <Tooltip title="It is already a parent of this entitlement, so the two would be nested in each other.">
            <span className="ml-2 inline-flex">
              <StatusChip intent="warning" dot={false} label="Circular" />
            </span>
          </Tooltip>
        ) : null
      }
      confirmLabel={meta.title}
      onApply={(ids) => {
        const gaps = meta.kind === 'requires' ? prerequisiteGaps(subjectId, ids) : [];
        if (gaps.length) {
          setPending({ ids, gaps });
          return;
        }
        for (const id of ids) addLink(...ends(id), meta.kind);
        onAdded(ids.length, shown);
      }}
      emptyIcon={meta.kind === 'gives' ? <AccountTreeOutlined /> : <RuleOutlined />}
      emptyTitle="No Entitlements to Link"
      emptyMessage={`${subject.applicationName} has no other entitlements that can be linked to ${subject.name} this way.`}
    />
    </>
  );
}

/** "A and B", "A, B and C". */
const listNames = (names: string[]) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`);
