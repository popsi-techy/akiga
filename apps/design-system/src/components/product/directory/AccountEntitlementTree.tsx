'use client';

/**
 * An app account's entitlements: one flat table of what is assigned to it, with
 * how each was assigned (Assignment Method, the same column as on a user identity's roles).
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
 * The shared pieces (`InheritedDrawer`, `linkSummary`) are also used by Entitlements V3.
 */
import * as React from 'react';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import WarningRounded from '@mui/icons-material/WarningRounded';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import {
  Button,
  Avatar,
  SegmentedControl,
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
  PathTrail,
  Tooltip,
  type Column,
} from '@ds/components';
import { ApplicationCell, EntitlementStatusChip, entitlementMeta } from './appResources';
import { RiskScoreChip } from './RiskScoreChip';
import { EntitlementTip } from './EntitlementTip';
import { ancestorsOf, dependenciesOf, inheritedFrom, loopGroupOf, type Dependency, type InheritedEntry } from '@/data/entitlement-links';
import { grantingRoles, listEntitlementRows, type AppAccountRow, type EntitlementRow, type GrantingRole } from '@/data/directory';
import { ASSIGNMENT_METHOD_LABEL, accountAssignmentMethods, type AssignmentMethod } from '@/data/assignment-method';
import { AssignmentMethodCell, assignmentMethodLabel } from './AssignmentMethodCell';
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

/**
 * Where an assignment comes from: "Direct", or the role that grants it with its kind under the
 * name. More than one role reads "+1" and lists them all on hover.
 */
/**
 * The other assignments that also pass `id` on, at any depth. Loop members are left out: they show
 * as Circular instead.
 */
export function inheritedVia(id: string, assigned: EntitlementRow[]): string[] {
  const others = new Map(assigned.filter((e) => e.id !== id).map((e) => [e.id, e.name]));
  const loop = loopGroupOf(id);
  return ancestorsOf(id)
    .filter((a) => others.has(a) && !loop.includes(a))
    .map((a) => others.get(a) as string);
}

export function AccountEntitlementTree({
  entitlements,
  account,
  query,
  onOpen,
  onRemove,
  onRemoveMany,
}: {
  /** The entitlements assigned to the account. */
  entitlements: EntitlementRow[];
  /** The account: its application and user identity say how each entitlement was assigned. */
  account: Pick<AppAccountRow, 'id' | 'applicationId' | 'identityId' | 'identityName'>;
  /** The page's search: matches assigned entitlements, and the entitlements they pass on. */
  query: string;
  /** Open an entitlement, assigned or inherited, beside the list. */
  onOpen: (e: EntitlementRow) => void;
  onRemove: (e: EntitlementRow) => void;
  /** Remove several at once, from the selection strip. */
  onRemoveMany: (es: EntitlementRow[]) => void;
}) {
  const groups = React.useMemo(() => buildGroups(entitlements), [entitlements]);
  const [selected, setSelected] = React.useState<string[]>([]);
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
  const [methodsOf, setMethodsOf] = React.useState<EntitlementRow | null>(null);
  const [linkedOf, setLinkedOf] = React.useState<{ entitlement: EntitlementRow; group: Group | null; query: string } | null>(null);

  const { id: accountId, applicationId, identityId, identityName } = account;
  const ownMethods = React.useMemo(
    () => accountAssignmentMethods({ id: accountId, applicationId, identityId, identityName }),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- read again when what it holds changes
    [accountId, applicationId, identityId, identityName, entitlements],
  );
  // Its own methods, then each other assignment that also passes it on.
  const methodsFor = (e: EntitlementRow): AssignmentMethod[] => [
    ...ownMethods(e.id, e.name),
    ...inheritedVia(e.id, entitlements).map((name) => ({ kind: 'inherited' as const, label: ASSIGNMENT_METHOD_LABEL.inherited, explanation: `Passed on by ${name}.` })),
  ];

  const rows: Row[] = view.map((g) => ({ id: g.parent.id, entitlement: g.parent }));

  const columns: Column<Row>[] = [
    {
      id: 'name',
      header: 'Entitlement',
      // Room for the name and a Circular chip; the fixed columns beside it would otherwise squeeze it out.
      width: 240,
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
      id: 'method',
      // How the account holds it, nothing else. The same column as on a user identity's roles.
      header: 'Assignment Method',
      width: 200,
      sortable: true,
      value: (r) => assignmentMethodLabel(methodsFor(r.entitlement)),
      render: (r) => <AssignmentMethodCell methods={methodsFor(r.entitlement)} subject={r.entitlement.name} onViewAll={() => setMethodsOf(r.entitlement)} />,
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
      // Everything it is linked to, read-only: the children it passes on, and its prerequisites,
      // dependents, pairs and circle. One count; the drawer splits them by kind.
      header: 'Linked Entitlements',
      width: 180,
      sortable: true,
      value: (r) => {
        const g = groupOf.get(r.id);
        return (g ? linkCount(g) : 0) + otherLinks(r.entitlement.id).length;
      },
      render: (r) => {
        const g = groupOf.get(r.id);
        const missing = g ? missingPrerequisites(g, held) : [];
        const n = (g ? linkCount(g) : 0) + otherLinks(r.entitlement.id).length;
        if (n === 0)
          return (
            <span className="flex items-center gap-1.5">
              <span className="text-text-secondary">None</span>
              <MissingPrerequisiteMark missing={missing} />
            </span>
          );
        const filtered = Boolean(q) && g && !g.own;
        return (
          <span className="flex items-center gap-1.5">
            <TextAction
              icon={<AccountTreeOutlined />}
              onClick={() => setLinkedOf({ entitlement: r.entitlement, group: g ?? null, query: filtered ? query : '' })}
            >
              {filtered && g ? `View Matches (${fmt(g.hits.length)})` : `View (${fmt(n)})`}
            </TextAction>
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
      render: (r) => <RowActions onRemove={() => onRemove(r.entitlement)} removeLabel={`Remove ${r.entitlement.name}`} />,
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
          selectable
          selectedIds={selected}
          onSelectionChange={setSelected}
          selectionToolbar={
            <Button
              size="sm"
              variant="tertiary"
              startIcon={<DeleteOutline sx={{ fontSize: 18 }} />}
              onClick={() => onRemoveMany(entitlements.filter((e) => selected.includes(e.id)))}
            >
              Remove
            </Button>
          }
          emptyTitle="No Matching Entitlements"
          emptyMessage="No assigned or linked entitlement matches your search."
        />
      </div>

      {methodsOf ? (
        <AssignmentMethodsDrawer entitlement={methodsOf} own={ownMethods(methodsOf.id, methodsOf.name)} roles={grantingRoles(identityId, methodsOf.id)} assigned={entitlements} onClose={() => setMethodsOf(null)} />
      ) : null}
      <InheritedDrawer group={viewAll?.group ?? null} initialQuery={viewAll?.query ?? ''} held={held} onClose={() => setViewAll(null)} />
      {linkedOf ? (
        <LinkedEntitlementsDrawer
          entitlement={linkedOf.entitlement}
          group={linkedOf.group}
          initialQuery={linkedOf.query}
          held={held}
          onClose={() => setLinkedOf(null)}
        />
      ) : null}
    </div>
  );
}

/** An assigned row: the avatar and the name. Its circle is in Linked Entitlements, not here. */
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

/**
 * A linked row's name: the avatar, the name and its ⓘ details card (how it is linked has its own
 * column).
 */
function LinkedName({ row }: { row: Row }) {
  const circular = row.inherited?.circular;
  return (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar name={row.entitlement.name} size="s" kind="entity" />
      <span className="flex min-w-0 items-center gap-1">
        <span className="min-w-0 truncate text-body-sm-medium text-text-primary" title={row.entitlement.name}>
          {row.entitlement.name}
        </span>
        <EntitlementTip entitlement={row.entitlement} />
      </span>
      {/* A classification beside the name, as type chips are (ADR-0040): no dot (ADR-0022). */}
      {circular && row.parent ? (
        <Tooltip title={`${row.parent.name} and ${row.entitlement.name} pass each other on.`}>
          <span className="inline-flex shrink-0">
            <StatusChip intent="warning" dot={false} label="Circular" />
          </span>
        </Tooltip>
      ) : null}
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
  // Other ways of holding it are not shown here: the path is the row's answer.
  const chips = row.blockedBy || e.alsoDirect;
  if (e.circular)
    return e.via.length === 0 ? (
      <span className="block truncate text-body-sm text-text-secondary">Each a parent of the other</span>
    ) : (
      <ViaPath via={e.via} size="body" />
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
          <ViaPath
            via={e.via}
            size="body"
            from={parent}
            to={row.entitlement}
            note={`Removing ${parent.name} from this account removes it, unless another assignment also passes it on.`}
          />
        </span>
      )}
      {chips && (
        <span className="mt-1 flex min-w-0 flex-wrap items-center gap-1.5">
          {row.blockedBy && <NotInheritedChip blockedBy={row.blockedBy} />}
          {e.alsoDirect && <StatusChip intent="neutral" dot={false} label="Also Assigned Directly" />}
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
export function ViaPath({
  via,
  size = 'caption',
  from,
  to,
  label,
  relation = 'child',
  note = 'Each passes on the next. Removing any link in the path removes it.',
}: {
  /** Body only: the hover card's last line. The entitlement page's default speaks of links; an account speaks of its assignment. */
  note?: string;
  /** Body only: which end the row is. A child names the step just above it, a parent the step just below. */
  relation?: 'child' | 'parent';
  via: EntitlementRow[];
  /** Body only: the cell's words; "2 Children in Between" by default. The chain is on hover. */
  label?: string;
  size?: 'caption' | 'body';
  /** Body only: the chain's two ends, drawn at the top and foot of the hover card. */
  from?: EntitlementRow;
  to?: EntitlementRow;
}) {
  const step = (e: EntitlementRow) => ({ id: e.id, label: e.name });
  if (size === 'caption') return <PathTrail steps={via.map(step)} />;
  // The counterpart of "Direct Child": there are entitlements in between; which ones is on hover.
  const n = via.length;
  label ??= relation === 'parent' ? `${n} ${n === 1 ? 'Parent' : 'Parents'} in Between` : `${n} ${n === 1 ? 'Child' : 'Children'} in Between`;
  return (
    <PathTrail
      mode="summary"
      steps={via.map(step)}
      label={label}
      from={from ? step(from) : undefined}
      to={to ? step(to) : undefined}
      cardTitle="Inheritance Path"
      cardNote={note}
    />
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
  circularFilter = true,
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
  /** The Circular Links quick filter. Off where a Circular tab already lists the circle. */
  circularFilter?: boolean;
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
        {circularFilter ? (
          <QuickFilter
            ariaLabel="Filter child entitlements"
            options={[{ value: 'circular', label: 'Circular Links', count: circularCount }]}
            value={only}
            onChange={setOnly}
          />
        ) : null}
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
/** Its links other than children: what it requires, what requires it, its pairs and its circle. */
type OtherLinkKind = 'requires' | 'requiredBy' | 'paired' | 'circular';
type OtherLink = { id: string; entitlement: EntitlementRow; kind: OtherLinkKind };
function otherLinks(id: string): OtherLink[] {
  const deps: OtherLink[] = dependenciesOf(id).map((d) => ({ id: `${d.kind}-${d.entitlement.id}`, entitlement: d.entitlement, kind: d.kind }));
  const loopIds = loopGroupOf(id).filter((m) => m !== id);
  if (!loopIds.length) return deps;
  const ents = new Map(listEntitlementRows().map((e) => [e.id, e]));
  const loop: OtherLink[] = loopIds
    .map((m) => ents.get(m))
    .filter((e): e is EntitlementRow => Boolean(e))
    .map((e) => ({ id: `circular-${e.id}`, entitlement: e, kind: 'circular' as const }));
  return [...deps, ...loop];
}

// The entitlement page's link names and order (EntitlementRelationships), so both read the same.
const LINK_TABS: { value: 'children' | OtherLinkKind; label: string; empty: string }[] = [
  { value: 'children', label: 'Children', empty: 'passes nothing on' },
  { value: 'circular', label: 'Circular', empty: 'is not in circular nesting' },
  { value: 'requires', label: 'Prerequisites', empty: 'has no prerequisites' },
  { value: 'requiredBy', label: 'Required For', empty: 'is not required for any entitlement' },
  { value: 'paired', label: 'Paired With', empty: 'is not paired with any entitlement' },
];

/**
 * Everything one assigned entitlement is linked to, read-only, one tab per kind of link: the
 * children it passes on (the full inherited table), then what it requires, what requires it, its
 * pairs and its circle. Links are changed on the entitlement, not here.
 */
function LinkedEntitlementsDrawer({
  entitlement,
  group,
  initialQuery,
  held,
  onClose,
}: {
  entitlement: EntitlementRow;
  group: Group | null;
  initialQuery: string;
  held: Set<string>;
  onClose: () => void;
}) {
  const others = otherLinks(entitlement.id);
  const counts = LINK_TABS.map((t) => (t.value === 'children' ? (group ? linkCount(group) : 0) : others.filter((o) => o.kind === t.value).length));
  const total = counts.reduce((a, b) => a + b, 0);
  const [tab, setTab] = React.useState(LINK_TABS[Math.max(0, counts.findIndex((c) => c > 0))].value);
  const current = LINK_TABS.find((t) => t.value === tab)!;
  return (
    <Drawer
      open
      onClose={onClose}
      icon={<AccountTreeOutlined />}
      title={`Linked Entitlements (${fmt(total)})`}
      // Children come and go with their parent; every other linked entitlement is its own row.
      subtitle="Entitlements linked to this one, by type of link. To remove one that is not a child, remove it from the Entitlements table."
      width={1000}
    >
      <SegmentedControl
        variant="compact"
        ariaLabel="Kind of link"
        value={tab}
        onChange={(v) => setTab(v as typeof tab)}
        options={LINK_TABS.map((t, i) => ({ value: t.value, label: `${t.label} (${fmt(counts[i])})` }))}
      />
      {counts[LINK_TABS.indexOf(current)] === 0 ? (
        // Nothing of this kind: just the message, no empty table.
        <EmptyState icon={<AccountTreeOutlined />} title={`No ${current.label}`} description={`${entitlement.name} ${current.empty}.`} />
      ) : tab === 'children' && group ? (
        <InheritedTable key={group.parent.id} group={group} initialQuery={initialQuery} held={held} inDrawer circularFilter={false} />
      ) : (
        <DataTable<OtherLink>
          columns={[
            {
              id: 'name',
              header: 'Entitlement',
              sortable: true,
              value: (o) => o.entitlement.name,
              render: (o) => (
                <span className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={o.entitlement.name} size="s" kind="entity" />
                  <span className="min-w-0 truncate text-body-sm-medium text-text-primary">{o.entitlement.name}</span>
                </span>
              ),
            },
            // The same entitlement columns as the main table and the children table.
            {
              id: 'type',
              header: 'Type',
              width: 120,
              sortable: true,
              value: (o) => entitlementMeta(o.entitlement.id, o.entitlement.name).type,
              render: (o) => <StatusChip intent="neutral" dot={false} label={entitlementMeta(o.entitlement.id, o.entitlement.name).type} />,
            },
            {
              id: 'application',
              header: 'Application',
              width: 150,
              sortable: true,
              value: (o) => o.entitlement.applicationName,
              render: (o) => <ApplicationCell id={o.entitlement.applicationId} name={o.entitlement.applicationName} />,
            },
            { id: 'risk', header: 'Risk Score', width: 136, sortable: true, value: (o) => o.entitlement.risk, render: (o) => <RiskScoreChip score={o.entitlement.risk} /> },
            {
              id: 'status',
              header: 'Status',
              width: 110,
              render: (o) => <EntitlementStatusChip active={entitlementMeta(o.entitlement.id, o.entitlement.name).active} />,
            },
          ]}
          rows={others.filter((o) => o.kind === tab)}
        />
      )}
    </Drawer>
  );
}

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
      width={1000}
    >
      <InheritedTable key={g.parent.id} group={g} initialQuery={initialQuery} held={held} inDrawer />
    </Drawer>
  );
}

/**
 * Every way an account holds one entitlement, opened from the blue ⓘ beside Multiple Methods — the
 * Access Retained drawer's pattern. One tab per kind of method, each a table, so a new kind is one
 * more tab and any number of each fits: technical roles, business roles, a direct assignment, and
 * every assignment that passes it on (the entitlements in between on hover).
 */
type MethodTab = 'technical' | 'business' | 'inherited';
type RoleMethod = { id: string; name: string; through?: string };
type ParentMethod = { id: string; parent: EntitlementRow; via: EntitlementRow[] };

function AssignmentMethodsDrawer({
  entitlement,
  own,
  roles,
  assigned,
  onClose,
}: {
  entitlement: EntitlementRow;
  /** Every method but parents: the one that is not a role shows as a note above the tabs. */
  own: AssignmentMethod[];
  roles: GrantingRole[];
  assigned: EntitlementRow[];
  onClose: () => void;
}) {
  const assignedIds = assigned.map((e) => e.id);
  const loop = loopGroupOf(entitlement.id);
  const technical: RoleMethod[] = roles.filter((r) => r.kind === 'technical').map((r) => ({ id: r.id, name: r.name }));
  const business: RoleMethod[] = roles.filter((r) => r.kind === 'business').map((r) => ({ id: r.id, name: r.name, through: r.through }));
  const parents: ParentMethod[] = ancestorsOf(entitlement.id)
    .map((id) => assigned.find((e) => e.id === id))
    .filter((e): e is EntitlementRow => Boolean(e) && !loop.includes(e!.id))
    .map((p) => ({ id: p.id, parent: p, via: inheritedFrom(p.id, assignedIds).find((x) => x.entitlement.id === entitlement.id)?.via ?? [] }));
  const alone = own.find((m) => m.kind !== 'technical-role' && m.kind !== 'business-role');
  const tabs: { value: MethodTab; label: string; count: number }[] = [
    { value: 'technical' as const, label: 'Technical Roles', count: technical.length },
    { value: 'business' as const, label: 'Business Roles', count: business.length },
    // Named for what is listed, like its role siblings: the assignments that pass it on.
    { value: 'inherited' as const, label: 'Parent Entitlements', count: parents.length },
  ];
  // An assignment without a role is a method too, but one with nothing to list: a note says it.
  const total = tabs.reduce((n, t) => n + t.count, 0) + (alone ? 1 : 0);
  const [tab, setTab] = React.useState<MethodTab>(tabs.find((t) => t.count > 0)?.value ?? 'technical');
  const roleName = (r: RoleMethod) => (
    <span className="flex min-w-0 items-center gap-2.5">
      <Avatar name={r.name} size="s" kind="entity" />
      <span className="min-w-0">
        <span className="block truncate text-body-sm-medium text-text-primary">{r.name}</span>
        {/* A business role that grants it only through one of its technical roles says which. */}
        {r.through ? <span className="block truncate text-caption text-text-secondary">{`Through ${r.through}`}</span> : null}
      </span>
    </span>
  );
  return (
    <Drawer
      open
      onClose={onClose}
      width={640}
      icon={<InfoOutlined />}
      title={`Assignment Methods (${total})`}
      subtitle={`${entitlement.name} is granted ${total} ways. Removing one leaves the others in place.`}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      {alone ? (
        // Counted in the total, but nothing to list: one note, so the tabs plus it add up.
        <InfoBanner title={alone.label} description={alone.explanation} />
      ) : null}
      <SegmentedControl
        variant="compact"
        ariaLabel="Assignment method kind"
        value={tab}
        onChange={(v) => setTab(v as MethodTab)}
        options={tabs.map((t) => ({ value: t.value, label: `${t.label} (${t.count})` }))}
      />
      {tabs.find((t) => t.value === tab)?.count === 0 ? (
        // Nothing of this kind: just the message, no empty table.
        <EmptyState
          icon={<InfoOutlined />}
          title={tab === 'technical' ? 'No Technical Roles' : tab === 'business' ? 'No Business Roles' : 'No Parent Entitlements'}
          description={
            tab === 'technical'
              ? `No technical role grants ${entitlement.name}.`
              : tab === 'business'
                ? `No business role grants ${entitlement.name}.`
                : `No other assignment passes ${entitlement.name} on.`
          }
        />
      ) : tab === 'technical' ? (
        <DataTable<RoleMethod>
          columns={[
            { id: 'name', header: 'Technical Role', sortable: true, value: (r) => r.name, render: roleName },
          ]}
          rows={technical}
        />
      ) : tab === 'business' ? (
        <DataTable<RoleMethod>
          columns={[
            { id: 'name', header: 'Business Role', sortable: true, value: (r) => r.name, render: roleName },
          ]}
          rows={business}
        />
      ) : (
        <DataTable<ParentMethod>
          columns={[
            {
              id: 'name',
              header: 'Parent Entitlement',
              sortable: true,
              value: (r) => r.parent.name,
              render: (r) => (
                <span className="flex min-w-0 items-center gap-2.5">
                  <Avatar name={r.parent.name} size="s" kind="entity" />
                  <span className="min-w-0 truncate text-body-sm-medium text-text-primary">{r.parent.name}</span>
                </span>
              ),
            },
            {
              id: 'how',
              header: 'Linked Through',
              width: 220,
              sortable: true,
              value: (r) => r.via.length,
              // The path is on hover, as in the Linked Through column.
              render: (r) =>
                r.via.length ? (
                  <ViaPath
                    via={r.via}
                    size="body"
                    from={r.parent}
                    to={entitlement}
                    label={`${r.via.length} ${r.via.length === 1 ? 'Entitlement' : 'Entitlements'} in Between`}
                    note={`Removing ${r.parent.name} from this account takes away this path only. The other methods keep it.`}
                  />
                ) : (
                  <span className="text-text-secondary">Direct Parent</span>
                ),
            },
          ]}
          rows={parents}
        />
      )}
    </Drawer>
  );
}
