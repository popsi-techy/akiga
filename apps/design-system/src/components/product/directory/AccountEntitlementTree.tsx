'use client';

/**
 * An app account's entitlements (Entitlements V2): one flat table of what is assigned to it, with
 * where each assignment comes from (Granted By: directly, or a role of the account's user identity).
 * The Child Entitlements column counts what each assignment passes on to the account and opens
 * it in a drawer: every child at any depth, with how (Direct Child, or via A › B) and what makes it
 * held twice. An inactive parent passes nothing on: the drawer says so once; an inactive
 * entitlement in between marks its rows Not Inherited. Searchable and paged, so a thousand is fine.
 *
 * An account page answers "what does this account have, and why", so the catalogue's rules
 * (prerequisites, required for, paired with) are not listed here: they belong to the entitlement
 * page and to assign and revoke. The one rule that is a fact about the account, a prerequisite it
 * does not hold, shows as a warning mark beside the count and as a banner in the drawer.
 *
 * Words: "Children" is the catalogue relationship (the entitlement page uses it too); "inherited"
 * is only ever said of access the account holds through it.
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
import WarningRounded from '@mui/icons-material/WarningRounded';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import {
  Avatar,
  DataTable,
  Drawer,
  EmptyState,
  EntityTitle,
  InfoBanner,
  Input,
  QuickFilter,
  RowActions,
  StatusChip,
  TextAction,
  Tooltip,
  type Column,
} from '@ds/components';
import { ApplicationCell, EntitlementStatusChip, entitlementMeta } from './appResources';
import { RiskScoreChip } from './RiskScoreChip';
import { dependenciesOf, inheritedFrom, type Dependency, type InheritedEntry } from '@/data/entitlement-links';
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

/** The entitlements an assignment passes on to the account (its children, at any depth). */
export const linkCount = (g: Group) => g.inherited.length;

/** Prerequisites of an assignment that the account does not hold: the one rule that is a fact about the account. */
export const missingPrerequisites = (g: Group, held: Set<string>) =>
  g.deps.filter((d) => d.kind === 'requires' && !held.has(d.entitlement.id)).map((d) => d.entitlement);

/** "Requires X and Y, which this account does not hold." */
export const missingSentence = (missing: EntitlementRow[]) =>
  `Requires ${missing.length === 1 ? missing[0].name : `${missing.slice(0, -1).map((m) => m.name).join(', ')} and ${missing[missing.length - 1].name}`}, which this account does not hold.`;

/** A warning mark beside an assignment's child count when a prerequisite is missing. */
export function MissingPrerequisiteMark({ missing }: { missing: EntitlementRow[] }) {
  if (missing.length === 0) return null;
  const text = missingSentence(missing);
  return (
    <Tooltip title={text}>
      <span tabIndex={0} aria-label={text} className="inline-flex shrink-0 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle">
        <WarningRounded aria-hidden sx={{ fontSize: 16, color: 'var(--ds-color-status-warning-fill)' }} />
      </span>
    </Tooltip>
  );
}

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

/** The children summary: "17 inherited · 3 High · 1 Circular". */
export function linkSummary(g: Group) {
  const inherited = g.inherited.filter((e) => !e.circular);
  const circular = g.inherited.length - inherited.length;
  const parts = inherited.length ? [summary(inherited)] : [];
  if (circular) parts.push(`${fmt(circular)} Circular`);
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
    // The value of a V3 card's "Granted By" fact: one line, the first role with its kind, the rest on hover.
    if (roles.length === 0) return <span className="truncate">Direct</span>;
    return (
      <Tooltip title={`Granted by ${all}.`}>
        <span className="min-w-0 truncate">
          {roles[0].name}
          <span className="text-text-secondary">{` (${ROLE_KIND[roles[0].kind]})`}</span>
          {roles.length > 1 && <span className="text-text-secondary">{` +${roles.length - 1}`}</span>}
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
    {
      id: 'application',
      header: 'Application',
      width: 170,
      sortable: true,
      value: (r) => r.entitlement.applicationName,
      render: (r) => <ApplicationCell id={r.entitlement.applicationId} name={r.entitlement.applicationName} />,
    },
    {
      id: 'granted',
      header: 'Granted By',
      width: 170,
      sortable: true,
      value: (r) => grantingRoles(identityId, r.entitlement.id)[0]?.name ?? 'Direct',
      render: (r) => <GrantedBy roles={grantingRoles(identityId, r.entitlement.id)} />,
    },
    { id: 'risk', header: 'Risk Score', width: 136, sortable: true, value: (r) => r.entitlement.risk, render: (r) => <RiskScoreChip score={r.entitlement.risk} /> },
    {
      id: 'status',
      header: 'Status',
      // 32 of cell padding + the 73px "Inactive" chip; 100 truncated it to "…".
      width: 110,
      render: (r) => <EntitlementStatusChip active={entitlementMeta(r.entitlement.id, r.entitlement.name).active} />,
    },
    {
      id: 'linked',
      header: 'Child Entitlements',
      // Header text + sort arrow + 32 padding is 169.
      width: 170,
      sortable: true,
      value: (r) => {
        const g = groupOf.get(r.id);
        return g ? linkCount(g) : 0;
      },
      render: (r) => {
        const g = groupOf.get(r.id);
        const missing = g ? missingPrerequisites(g, held) : [];
        if (!g || linkCount(g) === 0)
          return (
            <span className="flex items-center gap-1.5">
              <span className="text-text-secondary">None</span>
              <MissingPrerequisiteMark missing={missing} />
            </span>
          );
        const filtered = Boolean(q) && !g.own;
        return (
          // What it passes on: the count opens the full list, searchable and paged.
          <span className="flex items-center gap-1.5">
            <Tooltip title={linkSummary(g)}>
              <span className="inline-flex">
                <TextAction icon={<AccountTreeOutlined />} onClick={() => setViewAll({ group: g, query: filtered ? query : '' })}>
                  {filtered ? `View Matches (${fmt(g.hits.length)})` : `View (${fmt(linkCount(g))})`}
                </TextAction>
              </span>
            </Tooltip>
            <MissingPrerequisiteMark missing={missing} />
          </span>
        );
      },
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

      <InheritedDrawer group={viewAll?.group ?? null} initialQuery={viewAll?.query ?? ''} held={held} onClose={() => setViewAll(null)} />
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

/**
 * What one assignment passes on to the account, as a searchable, paged table: every child at any
 * depth, circular ones included (they are held too), each saying how (Direct Child, or via A › B).
 * Above it, once each: a prerequisite the account lacks, and an inactive parent passing nothing on.
 */
export function InheritedTable({
  group: g,
  initialQuery = '',
  held,
  onOpen,
  inDrawer = false,
}: {
  group: Group;
  /** The search it opens on, e.g. the page's search when only children matched it. */
  initialQuery?: string;
  /** What the account holds, assigned or inherited: a prerequisite is checked against it. */
  held: Set<string>;
  /** Opens the entitlement's side panel. Given inline on the page (V3 cards); left out in the drawer: a panel opening behind a drawer is a slider under a slider. */
  onOpen?: (e: EntitlementRow) => void;
  /** In a drawer the table fills the height and pages by 25; inline it takes its own height and pages by 10. */
  inDrawer?: boolean;
}) {
  const [query, setQuery] = React.useState(initialQuery);
  React.useEffect(() => setQuery(initialQuery), [initialQuery]);
  // One quick filter: the circular links, the ones an admin goes looking for to break.
  const [only, setOnly] = React.useState<'circular' | null>(null);
  const circularCount = g.inherited.filter((e) => e.circular).length;
  const missing = missingPrerequisites(g, held);

  const q = query.trim().toLowerCase();
  const hit = (e: EntitlementRow) => !q || e.name.toLowerCase().includes(q) || e.description.toLowerCase().includes(q);
  const rows: Row[] = g.inherited
    .filter((e) => hit(e.entitlement) && (only !== 'circular' || e.circular))
    .map((e) => ({ id: e.entitlement.id, entitlement: e.entitlement, parent: g.parent, inherited: e, blockedBy: g.inactive ? undefined : blockedByOf(e) }));

  // Every column has a pixel width, summing to 830 (the drawer's table), so DataTable holds them
  // as the table's minimum: beside the open side panel the table scrolls sideways instead of
  // squeezing Linked Through to nothing. Wider, the extra space is shared out.
  const columns: Column<Row>[] = [
    { id: 'name', header: 'Entitlement', width: 184, sortable: true, value: (r) => r.entitlement.name, render: (r) => <LinkedName row={r} /> },
    {
      id: 'application',
      header: 'Application',
      width: 130,
      sortable: true,
      value: (r) => r.entitlement.applicationName,
      render: (r) => <ApplicationCell id={r.entitlement.applicationId} name={r.entitlement.applicationName} />,
    },
    { id: 'how', header: 'Linked Through', width: 150, sortable: true, wrap: true, value: (r) => r.inherited?.via.length ?? 0, render: (r) => <LinkedThrough row={r} /> },
    { id: 'type', header: 'Type', width: 120, sortable: true, value: (r) => entitlementMeta(r.entitlement.id, r.entitlement.name).type, render: (r) => <StatusChip intent="neutral" dot={false} label={entitlementMeta(r.entitlement.id, r.entitlement.name).type} /> },
    { id: 'risk', header: 'Risk Score', width: 136, sortable: true, value: (r) => r.entitlement.risk, render: (r) => <RiskScoreChip score={r.entitlement.risk} /> },
    // The entitlement's own status. Whether the account inherits it is said above the table.
    { id: 'status', header: 'Status', width: 110, render: (r) => <EntitlementStatusChip active={entitlementMeta(r.entitlement.id, r.entitlement.name).active} /> },
  ];

  const banners = (
    <>
      {missing.length > 0 && (
        <div className="shrink-0">
          <InfoBanner tone="warning" title={missingSentence(missing)} />
        </div>
      )}
      {g.inactive && g.inherited.length > 0 && (
        // Said once for the whole list, so each row's Status stays the entitlement's own.
        <div className="shrink-0">
          <InfoBanner tone="warning" title={`${g.parent.name} is inactive, so this account does not inherit these.`} />
        </div>
      )}
    </>
  );

  if (g.inherited.length === 0) {
    return (
      <div className="flex flex-col gap-3">
        {banners}
        <EmptyState icon={<AccountTreeOutlined />} title="No Child Entitlements" description={`${g.parent.name} passes no entitlements on to this account.`} />
      </div>
    );
  }
  return (
    <div className={`flex flex-col gap-3 ${inDrawer ? 'h-full min-h-0' : ''}`}>
      {banners}
      {/* The quick filter sits beside the search it narrows, not across the table at the far edge. */}
      <div className="flex shrink-0 items-center gap-3">
        <div className="w-full max-w-sm">
          <Input
            placeholder={`Search by name e.g. ${g.inherited[0].entitlement.name}`}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
            aria-label={`Search child entitlements of ${g.parent.name}`}
          />
        </div>
        <QuickFilter
          ariaLabel="Filter child entitlements"
          options={[{ value: 'circular', label: 'Circular Links', count: circularCount }]}
          value={only}
          onChange={setOnly}
        />
      </div>
      <div className={inDrawer ? 'min-h-0 flex-1' : ''}>
        <DataTable<Row>
          layout="fixed"
          fillHeight={inDrawer}
          columns={columns}
          rows={rows}
          onRowClick={onOpen ? (r) => onOpen(r.entitlement) : undefined}
          defaultRowsPerPage={inDrawer ? 25 : 10}
          rowsPerPageOptions={inDrawer ? [25, 50, 100] : [10, 25, 50]}
          emptyTitle="No Matching Entitlements"
          emptyMessage="Try a different name."
        />
      </div>
    </div>
  );
}

/** What one assignment passes on to the account, in a drawer. */
export function InheritedDrawer({
  group,
  initialQuery,
  held,
  onClose,
}: {
  group: Group | null;
  initialQuery: string;
  held: Set<string>;
  onClose: () => void;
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
      title={<EntityTitle parts={['Child Entitlements of', { name: g.parent.name }, `(${fmt(linkCount(g))})`]} />}
      subtitle={`Entitlements ${g.parent.name} passes on, and how each reaches this account.`}
      width={880}
    >
      <InheritedTable key={g.parent.id} group={g} initialQuery={initialQuery} held={held} inDrawer />
    </Drawer>
  );
}
