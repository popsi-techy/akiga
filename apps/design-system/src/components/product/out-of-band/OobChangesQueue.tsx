"use client";

import * as React from "react";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import GavelOutlined from "@mui/icons-material/GavelOutlined";
import {
  Button,
  DataTable,
  FilterButton,
  FilterDrawer,
  Input,
  QuickFilter,
  Tabs,
  useToast,
  type FilterGroup,
  type FilterSelection,
  type TabItem,
} from "@ds/components";
import {
  hasRevertInFlight,
  oobReference,
  oobTypeMeta,
  resolveOobChanges,
  retryOobRevert,
  type OobChange,
  type OobResolveInput,
} from "@/data/out-of-band";
import { oobChangeColumns } from "@/components/product/directory/oobChangeColumns";
import { listObjectSyncRuns } from "@/data/reconciliation";
import {
  OutOfBandResolveDrawer,
  oobChangeSummary,
} from "@/components/product/directory/OutOfBandResolveDrawer";

/** How many applications get a quick filter: the ones with the most pending changes. */
const TOP_APPLICATIONS = 3;

type Tab = "pending" | "completed";

/**
 * Out-of-band changes across applications, Pending first, then Completed. The administrator's
 * Out-of-Band Changes page shows every one; a reviewer's Work Items shows those that name them. A row
 * opens the same review drawer on both, so a decision reads and saves the same.
 */
export function OobChangesQueue({
  title,
  lead,
  noun,
  pendingMessage,
  completedMessage,
  byApplication = false,
  applicationId,
  hideHeader = false,
  load,
  onItemsChange,
  pendingOnly = false,
}: {
  title: string;
  lead: string;
  /** What a row is called here, Title Case plural: "Work Items". */
  noun: string;
  pendingMessage: string;
  completedMessage: string;
  /** Offers the applications with the most pending changes as quick filters. */
  byApplication?: boolean;
  /** Opens the list filtered to this application. */
  applicationId?: string;
  /**
   * Inside a page that names it already: the Out-of-Band Changes tab of Provisioning Tasks. One
   * list, pending first, with Status as a filter: no second row of tabs under the page's.
   */
  hideHeader?: boolean;
  /** Opens with the Status filter set to Pending (embedded only): the page's Out-of-Band card. */
  pendingOnly?: boolean;
  /** Told whenever the changes are read again, so a page can keep its counts current. */
  onItemsChange?: (items: OobChange[]) => void;
  /** Reads the changes, newest first. Defined outside the component, so it stays the same. */
  load: () => OobChange[];
}) {
  const toast = useToast();
  const [tab, setTab] = React.useState<Tab>("pending");
  const [search, setSearch] = React.useState("");
  const [items, setItems] = React.useState<OobChange[]>([]);
  const [openIds, setOpenIds] = React.useState<string[]>([]);
  // Set when a row's Accept or Revert icon opened the change: that decision's modal shows at once.
  const [startDecision, setStartDecision] = React.useState<
    "accept" | "undo" | undefined
  >();
  const [selected, setSelected] = React.useState<string[]>([]);
  const [filterOpen, setFilterOpen] = React.useState(false);
  const [filters, setFilters] = React.useState<FilterSelection>({
    ...(applicationId ? { application: [applicationId] } : {}),
    ...(hideHeader && pendingOnly ? { status: ["pending"] } : {}),
  });

  const refresh = React.useCallback(() => setItems(load()), [load]);
  React.useEffect(() => refresh(), [refresh]);
  React.useEffect(() => onItemsChange?.(items), [items, onItemsChange]);
  // A revert settles on its own a few seconds later, so look again until none is running.
  React.useEffect(() => {
    if (!hasRevertInFlight(items)) return;
    const t = window.setTimeout(refresh, 6500);
    return () => window.clearTimeout(t);
  }, [items, refresh]);

  const pending = items.filter((c) => c.status === "open");
  const completed = items.filter((c) => c.status !== "open");
  const pick = (id: string) => filters[id] ?? [];
  const q = search.trim().toLowerCase();
  // Embedded (a tab of Provisioning Tasks): one list, pending first, narrowed by a Status filter
  // instead of a Pending / Completed switch.
  const base = hideHeader
    ? [...pending, ...completed]
    : tab === "pending"
      ? pending
      : completed;
  const shown = base
    .filter(
      (c) =>
        pick("status").length === 0 ||
        pick("status").includes(c.status === "open" ? "pending" : "completed"),
    )
    .filter(
      (c) =>
        pick("application").length === 0 ||
        pick("application").includes(c.applicationId),
    )
    .filter((c) => pick("type").length === 0 || pick("type").includes(c.type))
    .filter(
      (c) =>
        pick("resource").length === 0 ||
        pick("resource").includes(c.accountName ? "account" : "entitlement"),
    )
    .filter(
      (c) =>
        !q ||
        [
          c.accountName,
          c.identityName,
          c.entitlementName,
          c.applicationName,
          oobReference(c),
          oobTypeMeta(c.type).changeLabel,
          oobChangeSummary(c),
        ].some((v) => v?.toLowerCase().includes(q)),
    );
  const activeFilters = Object.values(filters).reduce(
    (n, v) => n + v.length,
    0,
  );
  const uniq = <T,>(xs: T[]) => Array.from(new Set(xs));
  const filterGroups: FilterGroup[] = [
    {
      id: "application",
      label: "Application",
      options: uniq(items.map((c) => c.applicationId)).map((id) => ({
        id,
        label: items.find((c) => c.applicationId === id)!.applicationName,
      })),
    },
    {
      id: "type",
      label: "Task",
      options: uniq(items.map((c) => c.type)).map((t) => ({
        id: t,
        label: oobTypeMeta(t).changeLabel,
      })),
    },
    ...(hideHeader
      ? [
          {
            id: "status",
            label: "Status",
            options: [
              { id: "pending", label: "Pending" },
              { id: "completed", label: "Completed" },
            ],
          },
        ]
      : []),
    {
      id: "resource",
      label: "Affected Resource",
      options: [
        { id: "account", label: "Account" },
        { id: "entitlement", label: "Entitlement" },
      ],
    },
  ];

  const pendingByApp = uniq(pending.map((c) => c.applicationId))
    .map((id) => {
      const of = pending.filter((c) => c.applicationId === id);
      return { value: id, label: of[0].applicationName, count: of.length };
    })
    .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label))
    .slice(0, TOP_APPLICATIONS);
  const onlyApp =
    pick("application").length === 1 ? pick("application")[0] : null;

  const tabs: TabItem[] = [
    { value: "pending", label: "Pending", count: pending.length },
    { value: "completed", label: "Completed", count: completed.length },
  ];

  // Status only on Completed:
  // every Pending row would say the same thing.
  const columns = oobChangeColumns({
    onOpen: (c, d) => {
      setStartDecision(d);
      setOpenIds([c.id]);
    },
    onRetry: (c) => retry(c),
  });

  const opened = openIds.flatMap((id) => items.find((c) => c.id === id) ?? []);
  const open = opened.length === 1 ? opened[0] : undefined;

  // A bulk decision can span applications: each application's changes are saved in its own store.
  const resolve = (ids: string[], input: OobResolveInput) => {
    const byApp = new Map<string, string[]>();
    for (const id of ids) {
      const c = items.find((x) => x.id === id);
      if (c)
        byApp.set(c.applicationId, [...(byApp.get(c.applicationId) ?? []), id]);
    }
    const done = Array.from(byApp).flatMap(([appId, appIds]) =>
      resolveOobChanges(appId, appIds, input),
    );
    setOpenIds([]);
    setSelected([]);
    refresh();
    const reverting = done.filter((c) => c.status === "reverting").length;
    toast.success(
      done.length > 1
        ? `${done.length} decisions saved.${reverting ? ` ${reverting} ${reverting === 1 ? "change is" : "changes are"} being reverted in the application.` : ""}`
        : reverting
          ? "Decision saved. The change is being reverted in the application."
          : "Decision saved. The change is accepted into IGA.",
    );
  };

  const retry = (c: OobChange) => {
    retryOobRevert(c.applicationId, c.id);
    setOpenIds([]);
    refresh();
    toast.info(
      "Retrying the revert. The change shows as Reverting until it finishes.",
    );
  };

  return (
    <div className="flex h-full flex-col">
      {hideHeader ? null : (
        <div className="mb-5 shrink-0">
          <h1 className="text-h2 tracking-tight text-text-primary">{title}</h1>
          <p className="mt-1 text-body text-text-secondary">{lead}</p>
        </div>
      )}

      {hideHeader ? null : (
        <div className="mb-4 shrink-0">
          <Tabs
            items={tabs}
            value={tab}
            onChange={(v) => {
              setTab(v as Tab);
              setSelected([]);
            }}
            aria-label={`${title} status`}
          />
        </div>
      )}

      <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
        <div className="min-w-[200px] max-w-sm flex-1">
          <Input
            aria-label={`Search ${noun.toLowerCase()}`}
            placeholder="Search by account or entitlement e.g. bob.smith"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
        </div>
        <FilterButton
          count={activeFilters}
          onClick={() => setFilterOpen(true)}
        />
        {byApplication && tab === "pending" && pendingByApp.length > 1 ? (
          <QuickFilter
            ariaLabel="Applications with the most pending changes"
            options={pendingByApp}
            value={onlyApp}
            onChange={(id) =>
              setFilters({ ...filters, application: id ? [id] : [] })
            }
          />
        ) : null}
      </div>

      <div className="min-h-0 flex-1">
        <DataTable<OobChange>
          layout="fixed"
          columns={columns}
          rows={shown}
          fillHeight
          // Bulk decisions on pending changes only; completed ones are read, not decided.
          selectable={hideHeader || tab === "pending"}
          // Only a pending change can be decided; a completed one is read.
          rowSelectDisabledReason={(c) =>
            c.status === "open" ? undefined : "Already decided"
          }
          selectedIds={selected}
          onSelectionChange={setSelected}
          selectionToolbar={
            <Button
              variant="tertiary"
              size="sm"
              startIcon={<GavelOutlined sx={{ fontSize: 16 }} />}
              onClick={() => {
                setStartDecision(undefined);
                setOpenIds(selected);
              }}
            >
              Resolve ({selected.length})
            </Button>
          }
          emptyTitle={
            q || activeFilters
              ? `No Matching ${noun}`
              : hideHeader
                ? `No ${noun}`
                : tab === "pending"
                  ? `No Pending ${noun}`
                  : `No Completed ${noun}`
          }
          emptyMessage={
            q || activeFilters
              ? "Nothing matches this search or filter. Clear them to see everything."
              : hideHeader || tab === "pending"
                ? pendingMessage
                : completedMessage
          }
        />
      </div>

      <FilterDrawer
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        groups={filterGroups}
        value={filters}
        onApply={setFilters}
        subtitle="Narrow the list by the criteria below."
      />

      <OutOfBandResolveDrawer
        open={opened.length > 0}
        changes={opened}
        onClose={() => setOpenIds([])}
        onResolve={resolve}
        onRetry={retry}
        initialDecision={startDecision}
      />
    </div>
  );
}
