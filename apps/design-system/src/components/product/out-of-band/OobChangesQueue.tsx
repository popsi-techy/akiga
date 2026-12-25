"use client";

import * as React from "react";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import GavelOutlined from "@mui/icons-material/GavelOutlined";
import PanToolAltOutlined from "@mui/icons-material/PanToolAltOutlined";
import UndoOutlined from "@mui/icons-material/UndoOutlined";
import {
  Avatar,
  Button,
  DataTable,
  Dialog,
  InfoBanner,
  StatusChip,
  Tooltip,
  type Column,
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
import {
  ApplicationIcon,
  appTypeOf,
} from "@/components/product/directory/appResources";
import { listObjectSyncRuns } from "@/data/reconciliation";
import {
  assignmentOf,
  canDecide,
  claimChanges,
  claimOf,
  claimState,
  needsClaim,
  releaseClaim,
  seedClaims,
} from "@/data/oob-claims";
import {
  OutOfBandResolveDrawer,
  oobChangeSummary,
} from "@/components/product/directory/OutOfBandResolveDrawer";

type Tab = "pending" | "completed";

/** Parked: handing a claimed change back to the team. Flip to restore the row's Release Claim icon. */
const RELEASE_CLAIM_ENABLED = false;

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
  applicationId,
  hideHeader = false,
  load,
  onItemsChange,
  pendingOnly = false,
  showIgaRecord = true,
  claims = false,
  showAssignment = claims,
}: {
  /** Assigned To and Claimed By columns, to read: the administrator's view of who has what. */
  showAssignment?: boolean;
  /**
   * The reviewer's queue: shows who each change is assigned to, and a change assigned to a team
   * must be claimed by one member before they can accept or revert it.
   */
  claims?: boolean;
  /** Shows the access request or task a change matches. Off on the reviewer's queue. */
  showIgaRecord?: boolean;
  title: string;
  lead: string;
  /** What a row is called here, Title Case plural: "Work Items". */
  noun: string;
  pendingMessage: string;
  completedMessage: string;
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
  const [quick, setQuick] = React.useState<"unclaimed" | null>(null);
  const [filters, setFilters] = React.useState<FilterSelection>({
    ...(applicationId ? { application: [applicationId] } : {}),
    ...(hideHeader && pendingOnly ? { status: ["pending"] } : {}),
  });

  const refresh = React.useCallback(() => {
    const next = load();
    if (showAssignment) seedClaims(next);
    setItems(next);
  }, [load, showAssignment]);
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
  // A team change nobody has picked up yet.
  const unclaimed = (c: OobChange) =>
    c.status === "open" && needsClaim(c) && !claimOf(c.id);
  const shown = base
    .filter((c) => quick !== "unclaimed" || unclaimed(c))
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
    .filter(
      (c) =>
        pick("operation").length === 0 ||
        pick("operation").includes(c.syncRun?.event ?? ""),
    )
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
      detailHeader: "Type",
      options: uniq(items.map((c) => c.applicationId)).map((id) => {
        const name = items.find((c) => c.applicationId === id)!.applicationName;
        return {
          id,
          label: name,
          icon: <ApplicationIcon id={id} name={name} />,
          detail: appTypeOf(id),
        };
      }),
    },
    {
      id: "operation",
      label: "Operation",
      options: uniq(items.flatMap((c) => c.syncRun?.event ?? []))
        .sort((a, b) => a.localeCompare(b))
        .map((e) => ({ id: e, label: e })),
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

  const tabs: TabItem[] = [
    { value: "pending", label: "Pending", count: pending.length },
    { value: "completed", label: "Completed", count: completed.length },
  ];

  // Status only on Completed:
  // every Pending row would say the same thing.
  // Claim asks first: once claimed, the others in the team can no longer act on it.
  const [confirmClaim, setConfirmClaim] = React.useState<string[] | null>(null);
  const claim = (ids: string[]) => setConfirmClaim(ids);
  const doClaim = (ids: string[]) => {
    claimChanges(ids);
    refresh();
    setSelected([]);
    toast.success(
      ids.length > 1
        ? `${ids.length} changes claimed. Your team sees that you have them.`
        : "Change claimed. Your team sees that you have it.",
    );
  };
  const release = (id: string) => {
    releaseClaim(id);
    refresh();
    toast.info("Claim released. Anyone in the team can claim the change.");
  };

  const claimColumns: Column<OobChange>[] = showAssignment
    ? [
        {
          id: "assignedTo",
          header: "Assigned To",
          width: 230,
          render: (c) => {
            const a = assignmentOf(c);
            const names = [...a.teams.map((t) => t.name), ...a.users.map((u) => u.name), ...a.roles];
            if (!names.length) return <span className="text-text-secondary">—</span>;
            const cell = (
              <span className="flex min-w-0 items-center gap-2">
                <Avatar name={names[0]} size="xs" kind={a.users.length && !a.teams.length ? "person" : "entity"} />
                <span className="truncate text-text-primary">{names[0]}</span>
                {names.length > 1 ? (
                  <span className="shrink-0 rounded-xs bg-subtle px-1 text-caption tabular-nums text-text-secondary">+{names.length - 1}</span>
                ) : null}
              </span>
            );
            // More than one: everyone gets it, and the first to claim it works on it.
            return names.length > 1 ? (
              <Tooltip
                title={
                  <span className="block">
                    {names.map((n) => (
                      <span key={n} className="block">{n}</span>
                    ))}
                  </span>
                }
              >
                {cell}
              </Tooltip>
            ) : (
              cell
            );
          },
        },
        {
          id: "claimedBy",
          // Only the claimer can decide, so on a decided change it shows who decided.
          header: "Claimed By",
          width: 170,
          render: (c) => {
            if (c.status !== "open") {
              const who = c.resolution?.by;
              if (!who) return <span className="text-text-secondary">—</span>;
              return (
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar name={who} size="xs" />
                  <span className="truncate text-text-primary">{who}</span>
                </span>
              );
            }
            const by = claimOf(c.id);
            // The administrator reads who has it; nobody here is "you".
            if (!claims) {
              if (by)
                return (
                  <span className="flex min-w-0 items-center gap-2">
                    <Avatar name={by.byName} size="xs" />
                    <span className="truncate text-text-primary">{by.byName}</span>
                  </span>
                );
              return (
                <span className="text-text-secondary">
                  {c.status !== "open" ? "—" : needsClaim(c) ? "Unclaimed" : "Not Needed"}
                </span>
              );
            }
            const state = claimState(c);
            if (state === "mine") return <StatusChip intent="info" dot={false} label="You" />;
            if (state === "other" && by)
              return (
                <span className="flex min-w-0 items-center gap-2">
                  <Avatar name={by.byName} size="xs" />
                  <span className="truncate text-text-primary">{by.byName}</span>
                </span>
              );
            if (state === "direct") return <span className="text-text-secondary">Not Needed</span>;
            return <span className="text-text-secondary">{c.status === "open" ? "Unclaimed" : "—"}</span>;
          },
        },
      ]
    : [];

  const columns = oobChangeColumns({
    onOpen: (c, d) => {
      setStartDecision(d);
      setOpenIds([c.id]);
    },
    onRetry: (c) => retry(c),
    extra: claimColumns,
    // Every Pending row would say Pending.
    showStatus: hideHeader || tab !== "pending",
    actionsWidth: claims && RELEASE_CLAIM_ENABLED ? 176 : 152,
    decidable: (c) => !claims || canDecide(claimState(c)),
    rowAction: claims
      ? (c) => {
          const state = claimState(c);
          if (state === "claimable")
            return (
              <Button variant="secondary" size="sm" onClick={() => claim([c.id])}>
                Claim
              </Button>
            );
          if (RELEASE_CLAIM_ENABLED && state === "mine" && c.status === "open")
            return (
              <Tooltip title="Release Claim">
                <Button variant="tertiary" size="sm" iconOnly aria-label="Release claim" onClick={() => release(c.id)}>
                  <UndoOutlined sx={{ fontSize: 18 }} />
                </Button>
              </Tooltip>
            );
          return null;
        }
      : undefined,
  });
  const selectedClaimable = claims ? selected.filter((id) => { const c = items.find((x) => x.id === id); return c && claimState(c) === "claimable"; }) : [];
  const selectedDecidable = claims ? selected.filter((id) => { const c = items.find((x) => x.id === id); return c && canDecide(claimState(c)); }) : selected;

  const opened = openIds.flatMap((id) => items.find((c) => c.id === id) ?? []);
  const open = opened.length === 1 ? opened[0] : undefined;

  // A team's change the reader has not claimed opens to read, with Claim as the way in.
  const lockFor = (c: OobChange | undefined) => {
    if (!claims || !c || c.status !== "open") return undefined;
    const state = claimState(c);
    if (canDecide(state)) return undefined;
    const a = assignmentOf(c);
    const teams = [...a.teams.map((t) => t.name), ...a.users.map((u) => u.name), ...a.roles].join(", ");
    if (state === "other") {
      const by = claimOf(c.id)?.byName ?? "A teammate";
      return {
        notice: (
          <InfoBanner
            title={`Claimed by ${by}`}
            description={`${by} is working on this change. You can read it, but only they can accept or revert it.`}
          />
        ),
      };
    }
    return {
      notice: (
        <InfoBanner
          title={`Assigned to ${teams || "More Than One Person"}`}
          description="More than one person can act on this change. Claim it to accept or revert it, and the others then see that you have it."
        />
      ),
      action:
        state === "claimable" ? (
          <Button startIcon={<PanToolAltOutlined />} onClick={() => claim([c.id])}>
            Claim
          </Button>
        ) : undefined,
    };
  };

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
          : "Decision saved. The change is accepted into the product.",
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
        {showAssignment && (hideHeader || tab === "pending") ? (
          <QuickFilter
            ariaLabel="Quick filters"
            options={[{ value: "unclaimed", label: "Unclaimed", count: base.filter(unclaimed).length }]}
            value={quick}
            onChange={setQuick}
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
          rowSelectDisabledReason={(c) => {
            if (c.status !== "open") return "Already decided";
            if (claims && claimState(c) === "other") return `Claimed by ${claimOf(c.id)?.byName ?? "a teammate"}`;
            return undefined;
          }}
          selectedIds={selected}
          onSelectionChange={setSelected}
          selectionToolbar={
            <>
              {selectedClaimable.length ? (
                <Button
                  variant="tertiary"
                  size="sm"
                  startIcon={<PanToolAltOutlined sx={{ fontSize: 16 }} />}
                  onClick={() => claim(selectedClaimable)}
                >
                  Claim ({selectedClaimable.length})
                </Button>
              ) : null}
              {selectedDecidable.length ? (
                <Button
                  variant="tertiary"
                  size="sm"
                  startIcon={<GavelOutlined sx={{ fontSize: 16 }} />}
                  onClick={() => {
                    setStartDecision(undefined);
                    setOpenIds(selectedDecidable);
                  }}
                >
                  Resolve ({selectedDecidable.length})
                </Button>
              ) : null}
            </>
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

      <Dialog
        open={!!confirmClaim}
        onClose={() => setConfirmClaim(null)}
        title={confirmClaim && confirmClaim.length > 1 ? `Claim ${confirmClaim.length} Changes?` : "Claim This Change?"}
        confirmLabel="Claim"
        onConfirm={() => {
          if (confirmClaim) doClaim(confirmClaim);
          setConfirmClaim(null);
        }}
      >
        {confirmClaim && confirmClaim.length > 1
          ? "You take these changes on. The others they are assigned to see that you have them and can no longer accept or revert them."
          : "You take this change on. The others it is assigned to see that you have it and can no longer accept or revert it."}
      </Dialog>
      <OutOfBandResolveDrawer
        open={opened.length > 0}
        changes={opened}
        onClose={() => setOpenIds([])}
        onResolve={resolve}
        onRetry={retry}
        initialDecision={startDecision}
        showIgaRecord={showIgaRecord}
        locked={lockFor(open)}
      />
    </div>
  );
}
