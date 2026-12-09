'use client';

/**
 * An app account's entitlements (Entitlements V2): one flat table of what is assigned to it, with
 * where each assignment comes from (Granted By: directly, or a role of the account's user identity).
 * The Linked Entitlements column counts everything linked to each assignment and opens it in a
 * drawer, one segment per kind of link:
 * - Inherited: every entitlement it passes on, at any depth, with how (Direct Child, or via A › B)
 *   and what makes it held twice. An inactive parent passes nothing on: the drawer says so once;
 *   an inactive entitlement in between marks its rows Not Inherited.
 * - Prerequisites, Required For, Paired With: the checks, which grant nothing, each with whether
 *   the account holds the other side.
 * Searchable and paged, so a thousand is fine.
 *
 * Search reaches inherited entitlements too: an assignment whose linked entitlements match stays
 * in the table, and its action opens the drawer on the matches.
 *
 * The shared pieces (`InheritedDrawer`, `GrantedBy`, `linkSummary`) are also used by Entitlements V3.
 */
import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Avatar,
  DataTable,
  Drawer,
  EmptyState,
  EntityTitle,
  InfoBanner,
  Input,
  RowActions,
  SegmentedControl,
  StatusChip,
  TextAction,
  Tooltip,
  type Column,
} from '@ds/components';
import { ApplicationCell, EntitlementStatusChip, entitlementMeta } from './appResources';
import { RiskScoreChip } from './RiskScoreChip';
import { dependenciesOf, inheritedFrom, type Dependency, type DependencyKind, type InheritedEntry } from '@/data/entitlement-links';
import { grantingRoles, type EntitlementRow, type GrantingRole } from '@/data/directory';
import { riskTier } from '@/lib/risk';

interface Row {
  id: string;
  entitlement: EntitlementRow;
  /** Set on an inherited row: the assigned entitlement it comes from, and how. */
  parent?: EntitlementRow;
  inherited?: InheritedEntry;
  /** An inactive entitlement in between (the parent itself active), so this one is not inherited. */
  blockedBy?: EntitlementRow;
  /** Set on a dependency row. */
  dependency?: Dependency;
}

export interface Group {
  parent: EntitlementRow;
  inherited: InheritedEntry[];
  /** Prerequisites, what requires it, and what is paired with it: checks, which grant nothing. */
  deps: Dependency[];
  /** The parent itself is inactive. */
  inactive: boolean;
}

export const fmt = (n: number) => n.toLocaleString('en-US');

/** Every entitlement linked to an assignment, of any kind. */
export const linkCount = (g: Group) => g.inherited.length + g.deps.length;

/** Builds the groups for an account's assignments. */
export function buildGroups(entitlements: EntitlementRow[]): Group[] {
  const ids = entitlements.map((e) => e.id);
  return entitlements.map((p) => ({
    parent: p,
    inherited: inheritedFrom(p.id, ids).sort(byRisk),
    deps: dependenciesOf(p.id),
    inactive: !entitlementMeta(p.id, p.name).active,
  }));
}

/** What the account holds, assigned or inherited: a dependency's other side is checked against it. */
export const heldIds = (groups: Group[]) => new Set(groups.flatMap((g) => [g.parent.id, ...g.inherited.map((e) => e.entitlement.id)]));

/** "1,000 inherited · 12 Critical · 40 High": the parent's summary, so risk shows before expanding. */
export function summary(inherited: InheritedEntry[]) {
  const critical = inherited.filter((e) => riskTier(e.entitlement.risk) === 'critical').length;
  const high = inherited.filter((e) => riskTier(e.entitlement.risk) === 'high').length;
  return [`${fmt(inherited.length)} inherited`, critical ? `${fmt(critical)} Critical` : '', high ? `${fmt(high)} High` : '']
    .filter(Boolean)
    .join(' · ');
}

const DEP_NOUN: Record<DependencyKind, [string, string]> = {
  requires: ['Prerequisite', 'Prerequisites'],
  requiredBy: ['Required For', 'Required For'],
  paired: ['Paired', 'Paired'],
};

/** The inherited summary, then one count per kind of check: "17 inherited · 3 High · 1 Prerequisite · 1 Paired". */
export function linkSummary(g: Group) {
  const inherited = g.inherited.filter((e) => !e.circular);
  const circular = g.inherited.length - inherited.length;
  const parts = inherited.length ? [summary(inherited)] : [];
  if (circular) parts.push(`${fmt(circular)} Circular`);
  (['requires', 'requiredBy', 'paired'] as DependencyKind[]).forEach((k) => {
    const n = g.deps.filter((d) => d.kind === k).length;
    if (n) parts.push(`${fmt(n)} ${DEP_NOUN[k][n === 1 ? 0 : 1]}`);
  });
  return parts.join(' · ');
}

export const byRisk = (a: InheritedEntry, b: InheritedEntry) => b.entitlement.risk - a.entitlement.risk || a.entitlement.name.localeCompare(b.entitlement.name);

const ROLE_KIND: Record<GrantingRole['kind'], string> = { technical: 'Technical Role', business: 'Business Role' };

/**
 * Where an assignment comes from: "Direct", or the role that grants it with its kind under the
 * name. More than one role reads "+1" and lists them all on hover.
 */
export function GrantedBy({ roles, inline = false }: { roles: GrantingRole[]; inline?: boolean }) {
  const all = roles.map((r) => `${r.name} (${ROLE_KIND[r.kind]}${r.through ? `, through ${r.through}` : ''})`).join(', ');
  if (inline) {
    // A caption fact on a V3 card.
    if (roles.length === 0) return <span>Assigned directly</span>;
    return (
      <Tooltip title={`Granted by ${all}.`}>
        <span className="min-w-0 truncate">
          Granted by <span className="text-text-primary">{roles[0].name}</span>
          {` (${ROLE_KIND[roles[0].kind]})`}
          {roles.length > 1 && ` +${roles.length - 1}`}
        </span>
      </Tooltip>
    );
  }
  if (roles.length === 0) return <span className="text-body-sm text-text-primary">Direct</span>;
  return (
    <Tooltip title={`Granted by ${all}.`}>
      <span className="block min-w-0">
        <span className="flex min-w-0 items-center gap-1 text-body-sm text-text-primary">
          <span className="min-w-0 truncate">{roles[0].name}</span>
          {roles.length > 1 && <span className="shrink-0 text-text-secondary">{`+${roles.length - 1}`}</span>}
        </span>
        <span className="block truncate text-caption text-text-secondary">{ROLE_KIND[roles[0].kind]}</span>
      </span>
    </Tooltip>
  );
}

export function AccountEntitlementTree({
  entitlements,
  identityId,
  query,
  onOpen,
  onRemove,
}: {
  /** The entitlements assigned to the account. */
  entitlements: EntitlementRow[];
  /** The account's user identity, whose roles may grant its entitlements. Null for an orphan. */
  identityId: string | null;
  /** The page's search: matches assigned entitlements, and the entitlements they pass on. */
  query: string;
  /** Open an entitlement, assigned or inherited, beside the list. */
  onOpen: (e: EntitlementRow) => void;
  onRemove: (e: EntitlementRow) => void;
}) {
  const groups = React.useMemo(() => buildGroups(entitlements), [entitlements]);
  const held = React.useMemo(() => heldIds(groups), [groups]);
  const multiApp = new Set(entitlements.map((e) => e.applicationId)).size > 1;

  const q = query.trim().toLowerCase();
  const matches = (e: EntitlementRow) => !q || e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q);
  /** Per assignment: what the search leaves of what it passes on (all of it when the assignment itself matches). */
  const view = groups
    .map((g) => {
      const own = matches(g.parent);
      const hits = q && !own ? g.inherited.filter((e) => matches(e.entitlement)) : g.inherited;
      return { ...g, hits, own };
    })
    .filter((g) => !q || g.own || g.hits.length > 0);
  const groupOf = new Map(view.map((g) => [g.parent.id, g]));

  // The assignment whose linked entitlements are open in the drawer, and the search it opens on.
  const [viewAll, setViewAll] = React.useState<{ group: Group; query: string } | null>(null);

  const rows: Row[] = view.map((g) => ({ id: g.parent.id, entitlement: g.parent }));

  const columns: Column<Row>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      sortable: true,
      value: (r) => r.entitlement.name,
      render: (r) => <AssignedName row={r} />,
    },
    {
      id: 'type',
      header: 'Type',
      width: 110,
      sortable: true,
      value: (r) => entitlementMeta(r.entitlement.id, r.entitlement.name).type,
      // A classification, so a neutral chip without a dot (ADR-0022). The name is the configured entitlement type's.
      render: (r) => <StatusChip intent="neutral" dot={false} label={entitlementMeta(r.entitlement.id, r.entitlement.name).type} />,
    },
    ...(multiApp
      ? [
          {
            id: 'application',
            header: 'Application',
            width: 170,
            sortable: true,
            value: (r: Row) => r.entitlement.applicationName,
            render: (r: Row) => <ApplicationCell id={r.entitlement.applicationId} name={r.entitlement.applicationName} />,
          },
        ]
      : []),
    {
      id: 'granted',
      header: 'Granted By',
      width: 170,
      sortable: true,
      value: (r) => grantingRoles(identityId, r.entitlement.id)[0]?.name ?? 'Direct',
      render: (r) => <GrantedBy roles={grantingRoles(identityId, r.entitlement.id)} />,
    },
    {
      id: 'linked',
      header: 'Linked Entitlements',
      width: 140,
      sortable: true,
      value: (r) => {
        const g = groupOf.get(r.id);
        return g ? linkCount(g) : 0;
      },
      render: (r) => {
        const g = groupOf.get(r.id);
        if (!g || linkCount(g) === 0) return <span className="text-text-secondary">None</span>;
        const filtered = Boolean(q) && !g.own;
        return (
          // Everything linked to it, by kind: the count opens the full list, searchable and paged.
          <Tooltip title={linkSummary(g)}>
            <span className="inline-flex">
              <TextAction icon={<AccountTreeOutlined />} onClick={() => setViewAll({ group: g, query: filtered ? query : '' })}>
                {filtered ? `View Matches (${fmt(g.hits.length)})` : `View (${fmt(linkCount(g))})`}
              </TextAction>
            </span>
          </Tooltip>
        );
      },
    },
    { id: 'risk', header: 'Risk Score', width: 120, sortable: true, value: (r) => r.entitlement.risk, render: (r) => <RiskScoreChip score={r.entitlement.risk} /> },
    {
      id: 'status',
      header: 'Status',
      width: 100,
      render: (r) => <EntitlementStatusChip active={entitlementMeta(r.entitlement.id, r.entitlement.name).active} />,
    },
    {
      id: 'actions',
      header: 'Actions',
      width: 88,
      align: 'right',
      render: (r) => <RowActions onRemove={() => onRemove(r.entitlement)} removeLabel={`Remove ${r.entitlement.name}`} removeTooltip="Remove Entitlement" />,
    },
  ];

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1">
        <DataTable<Row>
          layout="fixed"
          fillHeight
          columns={columns}
          rows={rows}
          onRowClick={(r) => onOpen(r.entitlement)}
          paginated={rows.length > 10}
          emptyTitle="No Matching Entitlements"
          emptyMessage="No assigned or linked entitlement matches your search."
        />
      </div>

      <InheritedDrawer group={viewAll?.group ?? null} initialQuery={viewAll?.query ?? ''} held={held} onClose={() => setViewAll(null)} onOpen={onOpen} />
    </div>
  );
}

/** An assigned row: the avatar and the name. */
function AssignedName({ row }: { row: Row }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar name={row.entitlement.name} size="s" kind="entity" />
      <span className="min-w-0 truncate text-body-sm-strong text-text-primary" title={row.entitlement.name}>
        {row.entitlement.name}
      </span>
    </span>
  );
}

/** A linked row's name: the avatar and the name, nothing else (how it is linked has its own column). */
function LinkedName({ row }: { row: Row }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar name={row.entitlement.name} size="s" kind="entity" />
      <span className="min-w-0 truncate text-body-sm-medium text-text-primary" title={row.entitlement.name}>
        {row.entitlement.name}
      </span>
    </span>
  );
}

/**
 * How an inherited entitlement reaches the account: "Direct Child" for a direct child, otherwise the
 * entitlements in between. Under it, what changes that: a circle, an inactive step, or a second
 * way of holding it.
 */
function LinkedThrough({ row }: { row: Row }) {
  const e = row.inherited as InheritedEntry;
  const parent = row.parent as EntitlementRow;
  // An assignment already named in the path ("via SYSADMIN") is not news a second time.
  const others = e.alsoThrough.filter((o) => !e.via.some((v) => v.id === o.id));
  const chips = e.circular || row.blockedBy || e.alsoDirect || others.length > 0;
  if (e.circular)
    return e.via.length === 0 ? (
      <span className="block truncate text-body-sm text-text-secondary">Each a parent of the other</span>
    ) : (
      <span className="flex min-w-0 flex-wrap items-center gap-1 text-body-sm text-text-secondary" title={`Through ${e.via.map((v) => v.name).join(' › ')}`}>
        Through <ViaPath via={e.via} size="body" />
      </span>
    );
  return (
    <span className="block min-w-0">
      {e.via.length === 0 ? (
        // The drawer is already named for the parent, so a direct child does not repeat it.
        <span className="block truncate text-body-sm text-text-secondary" title={`Direct child of ${parent.name}`}>
          Direct Child
        </span>
      ) : (
        <span className="flex min-w-0 items-center gap-1.5">
          <ViaPath via={e.via} size="body" />
          {/* The path names only the steps between; the tip says the whole chain in words. */}
          <Tooltip
            title={`${[parent, ...e.via, row.entitlement].map((x) => x.name).join(' › ')}. Each is a parent of the next, so holders of ${parent.name} inherit ${row.entitlement.name}. Removing any link in this chain removes it.`}
          >
            <span aria-label={`How ${row.entitlement.name} is inherited`} tabIndex={0} className="inline-flex shrink-0 text-icon-subtle hover:text-icon">
              <InfoOutlined sx={{ fontSize: 15 }} aria-hidden />
            </span>
          </Tooltip>
        </span>
      )}
      {chips && (
        <span className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
          {e.circular && (
            <Tooltip title={`${parent.name} and ${row.entitlement.name} pass each other on.`}>
              <span className="inline-flex">
                <StatusChip intent="warning" dot={false} label="Circular" />
              </span>
            </Tooltip>
          )}
          {row.blockedBy && <NotInheritedChip blockedBy={row.blockedBy} />}
          {e.alsoDirect && <StatusChip intent="neutral" dot={false} label="Also Assigned Directly" />}
          {others.length > 0 && (
            <Tooltip title={`Also inherited through ${others.map((o) => o.name).join(', ')}. Removing ${parent.name} alone does not remove it.`}>
              <span className="inline-flex">
                <StatusChip intent="neutral" dot={false} label={others.length === 1 ? `Also Through ${others[0].name}` : `Also Through ${others.length} Others`} />
              </span>
            </Tooltip>
          )}
        </span>
      )}
    </span>
  );
}

export function NotInheritedChip({ blockedBy }: { blockedBy: EntitlementRow }) {
  return (
    <Tooltip title={`${blockedBy.name} is inactive, so it passes nothing on.`}>
      <span className="inline-flex shrink-0">
        <StatusChip intent="neutral" dot={false} label="Not Inherited" />
      </span>
    </Tooltip>
  );
}

/** The first inactive entitlement between an active assignment and this one, if any. */
export const blockedByOf = (e: InheritedEntry) => e.via.find((v) => !entitlementMeta(v.id, v.name).active);

/** "via A › B": the entitlements between the assigned one and this one. */
export function ViaPath({ via, size = 'caption' }: { via: EntitlementRow[]; size?: 'caption' | 'body' }) {
  return (
    // In a table cell (body) the path wraps, so every step stays readable; in a caption line it truncates.
    <span
      className={`flex min-w-0 items-center gap-0.5 ${size === 'body' ? 'flex-wrap text-body-sm text-text-primary' : 'text-caption text-text-secondary'}`}
      title={`via ${via.map((v) => v.name).join(' › ')}`}
    >
      <span className="mr-0.5 shrink-0 text-text-secondary">{size === 'body' ? 'Via' : 'via'}</span>
      {via.map((v, i) => (
        <React.Fragment key={v.id}>
          {i > 0 && <ChevronRight sx={{ fontSize: 14 }} className="shrink-0 text-icon-subtle" aria-hidden />}
          <span className={size === 'body' ? '' : 'truncate'}>{v.name}</span>
        </React.Fragment>
      ))}
    </span>
  );
}

type Segment = 'inherited' | 'circular' | DependencyKind;

/**
 * Everything linked to one assignment, one segment per kind of link, each a searchable, paged
 * table. Inherited rows say how they are linked (Direct Child, or via A › B); the checks say whether
 * the account holds the other side.
 */
export function InheritedTable({
  group: g,
  initialQuery = '',
  held,
  onOpen,
  inDrawer = false,
}: {
  group: Group;
  /** The search it opens on, e.g. the page's search when only linked entitlements matched it. */
  initialQuery?: string;
  /** What the account holds, assigned or inherited. */
  held: Set<string>;
  onOpen: (e: EntitlementRow) => void;
  /** In a drawer the table fills the height and pages by 25; inline it takes its own height and pages by 10. */
  inDrawer?: boolean;
}) {
  const [query, setQuery] = React.useState(initialQuery);
  React.useEffect(() => setQuery(initialQuery), [initialQuery]);
  // A circular peer is its own kind of link, not one more inherited entitlement: each gives the other.
  const inheritedOnly = g.inherited.filter((e) => !e.circular);
  const circularOnly = g.inherited.filter((e) => e.circular);
  const count = (k: Segment) =>
    k === 'inherited' ? inheritedOnly.length : k === 'circular' ? circularOnly.length : g.deps.filter((d) => d.kind === k).length;
  // Every kind always shows, with its count: a zero says "none of these" as plainly as a number does.
  const segments: Segment[] = ['inherited', 'circular', 'requires', 'requiredBy', 'paired'];
  const [segment, setSegment] = React.useState<Segment>(() => segments.find((k) => count(k) > 0) ?? 'inherited');

  const q = query.trim().toLowerCase();
  const hit = (e: EntitlementRow) => !q || e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q);
  const inSegment = segment === 'inherited' || segment === 'circular';
  const rows: Row[] =
    inSegment
      ? (segment === 'circular' ? circularOnly : inheritedOnly)
          .filter((e) => hit(e.entitlement))
          .map((e) => ({ id: e.entitlement.id, entitlement: e.entitlement, parent: g.parent, inherited: e, blockedBy: g.inactive ? undefined : blockedByOf(e) }))
      : g.deps.filter((d) => d.kind === segment && hit(d.entitlement)).map((d) => ({ id: d.entitlement.id, entitlement: d.entitlement, parent: g.parent, dependency: d }));

  const tail: Column<Row>[] = [
    { id: 'type', header: 'Type', width: 120, sortable: true, value: (r) => entitlementMeta(r.entitlement.id, r.entitlement.name).type, render: (r) => <StatusChip intent="neutral" dot={false} label={entitlementMeta(r.entitlement.id, r.entitlement.name).type} /> },
    { id: 'risk', header: 'Risk Score', width: 130, sortable: true, value: (r) => r.entitlement.risk, render: (r) => <RiskScoreChip score={r.entitlement.risk} /> },
    // The entitlement's own status. Whether the account inherits it is said above the table.
    { id: 'status', header: 'Status', width: 110, render: (r) => <EntitlementStatusChip active={entitlementMeta(r.entitlement.id, r.entitlement.name).active} /> },
  ];
  const columns: Column<Row>[] =
    inSegment
      ? [
          { id: 'name', header: 'Entitlement', width: 210, sortable: true, value: (r) => r.entitlement.name, render: (r) => <LinkedName row={r} /> },
          { id: 'how', header: 'Linked Through', sortable: true, wrap: true, value: (r) => r.inherited?.via.length ?? 0, render: (r) => <LinkedThrough row={r} /> },
          ...tail,
        ]
      : [
          { id: 'name', header: 'Entitlement', sortable: true, value: (r) => r.entitlement.name, render: (r) => <LinkedName row={r} /> },
          {
            id: 'held',
            header: 'On This Account',
            width: 150,
            sortable: true,
            value: (r) => (held.has(r.entitlement.id) ? 1 : 0),
            render: (r) =>
              held.has(r.entitlement.id) ? (
                <StatusChip intent="success" label="Held" />
              ) : segment === 'requiredBy' ? (
                <StatusChip intent="neutral" label="Not Held" />
              ) : (
                // A prerequisite or a pair the account lacks: the check is not met.
                <StatusChip intent="warning" label="Missing" />
              ),
          },
          ...tail,
        ];

  if (linkCount(g) === 0) {
    return <EmptyState icon={<AccountTreeOutlined />} title="Nothing Linked" description={`${g.parent.name} has no linked entitlements.`} />;
  }
  return (
    <div className={`flex flex-col gap-3 ${inDrawer ? 'h-full min-h-0' : ''}`}>
      <div className="shrink-0">
        <SegmentedControl<Segment>
          variant="compact"
          ariaLabel="Kind of link"
          value={segment}
          onChange={setSegment}
          options={segments.map((k) => ({ value: k, label: SEGMENT_LABEL[k], count: count(k) }))}
        />
      </div>
      {segment === 'circular' && circularOnly.length > 0 && (
        <div className="shrink-0">
          <InfoBanner
            tone="warning"
            title={`${g.parent.name} and ${circularOnly.map((e) => e.entitlement.name).join(', ')} are each a parent of the other, so holding one gives all of them.`}
          />
        </div>
      )}
      {segment === 'inherited' && g.inactive && inheritedOnly.length > 0 && (
        // Said once for the whole list, so each row's Status stays the entitlement's own.
        <div className="shrink-0">
          <InfoBanner tone="warning" title={`${g.parent.name} is inactive, so these are not inherited.`} />
        </div>
      )}
      {count(segment) > 0 && <div className="flex shrink-0 items-center justify-between gap-3">
        <div className="w-full max-w-sm">
          <Input
            placeholder={`Search by name e.g. ${(segment === 'inherited' ? inheritedOnly[0]?.entitlement.name : segment === 'circular' ? circularOnly[0]?.entitlement.name : g.deps.find((d) => d.kind === segment)?.entitlement.name) ?? 'Report Admin'}`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            aria-label={`Search entitlements linked to ${g.parent.name}`}
          />
        </div>
      </div>}
      <div className={inDrawer ? 'min-h-0 flex-1' : ''}>
        {count(segment) === 0 ? (
          <EmptyState icon={<AccountTreeOutlined />} title={EMPTY[segment].title} description={EMPTY[segment].description(g.parent.name)} />
        ) : (
          <DataTable<Row>
            key={segment}
            layout="fixed"
            fillHeight={inDrawer}
            columns={columns}
            rows={rows}
            onRowClick={(r) => onOpen(r.entitlement)}
            defaultRowsPerPage={inDrawer ? 25 : 10}
            rowsPerPageOptions={inDrawer ? [25, 50, 100] : [10, 25, 50]}
            emptyTitle="No Matching Entitlements"
            emptyMessage="Try a different name."
          />
        )}
      </div>
    </div>
  );
}

/** A segment with nothing in it, said for that kind of link. */
const SEGMENT_LABEL: Record<Segment, string> = {
  inherited: 'Inherited',
  circular: 'Circular',
  requires: 'Prerequisites',
  requiredBy: 'Required For',
  paired: 'Paired With',
};

const EMPTY: Record<Segment, { title: string; description: (name: string) => string }> = {
  circular: { title: 'No Circular Links', description: (n) => `${n} is not in a circular link with any other entitlement.` },
  inherited: { title: 'Nothing Inherited', description: (n) => `${n} has no children, so its holders inherit nothing through it.` },
  requires: { title: 'No Prerequisites', description: (n) => `${n} can be assigned without any other entitlement first.` },
  requiredBy: { title: 'Not Required For Any', description: (n) => `No entitlement needs ${n} assigned first.` },
  paired: { title: 'Not Paired', description: (n) => `${n} is not assigned or revoked together with any other entitlement.` },
};

/** Everything linked to one assignment, in a drawer. */
export function InheritedDrawer({
  group,
  initialQuery,
  held,
  onClose,
  onOpen,
}: {
  group: Group | null;
  initialQuery: string;
  held: Set<string>;
  onClose: () => void;
  onOpen: (e: EntitlementRow) => void;
}) {
  // Holds the last group while the drawer animates closed.
  const [last, setLast] = React.useState<Group | null>(group);
  React.useEffect(() => {
    if (group) setLast(group);
  }, [group]);
  const g = group ?? last;
  if (!g) return null;
  return (
    <Drawer
      open={group !== null}
      onClose={onClose}
      icon={<AccountTreeOutlined />}
      title={<EntityTitle parts={['Linked Entitlements of', { name: g.parent.name }, `(${fmt(linkCount(g))})`]} />}
      subtitle={`Entitlements linked to ${g.parent.name}, and how each is linked.`}
      width={880}
    >
      <InheritedTable key={g.parent.id} group={g} initialQuery={initialQuery} held={held} onOpen={onOpen} inDrawer />
    </Drawer>
  );
}
