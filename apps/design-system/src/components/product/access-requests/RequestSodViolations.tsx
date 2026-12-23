"use client";

import * as React from "react";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import InfoOutlined from "@mui/icons-material/InfoOutlined";
import GppMaybeOutlined from "@mui/icons-material/GppMaybeOutlined";
import PolicyOutlined from "@mui/icons-material/PolicyOutlined";
import DeleteOutline from "@mui/icons-material/DeleteOutline";
import {
  Accordion,
  Avatar,
  Button,
  Card,
  type Column,
  DataTable,
  Drawer,
  InfoBanner,
  InfoTip,
  SegmentedControl,
  StatusChip,
  TextAction,
  Tooltip,
} from "@ds/components";
import { EntityAvatar } from "@/components/product/directory";
import { EntitlementNameWithInfo } from "@/components/product/sod/AccessDetails";
import { sodAccess, sodRuleCode } from "@/data/sod-seed";
import { ApplicationCell } from "@/components/product/directory/appResources";
import type { AccessRequest } from "@/data/access-request-types";
import type { MyEntitlement } from "@/data/my-assets";
import {
  requestSodConflicts,
  type ConflictingAccess,
  type RequestSodConflict,
} from "@/data/request-sod";
import { getActiveRuleset, getSodPolicy } from "@/data/sod-policies";
import { AccessChip, SeverityChip } from "@/components/product/sod/labels";
import type { SodAccessRef, SodRuleNode } from "@/data/sod-types";

export interface SodRemoval {
  itemId: string;
  name: string;
  /** How many of the violated policies this removal clears. */
  count: number;
}

/**
 * The fewest requested items whose removal clears every violation, most effective first: the
 * request-side version of the resolution workspace's Smart Suggestion. Greedy, re-checking the
 * policies after each pick, since one removal can clear several policies at once.
 */
export function suggestSodRemovals(
  request: AccessRequest,
  held: MyEntitlement[],
): SodRemoval[] {
  const picks: SodRemoval[] = [];
  let items = request.items ?? [];
  for (let guard = 0; guard < 20; guard++) {
    const conflicts = requestSodConflicts({ ...request, items }, held);
    if (!conflicts.length) return picks;
    const tally = new Map<string, { name: string; count: number }>();
    for (const c of conflicts) {
      for (const id of new Set(
        c.access.map((a) => a.itemId).filter((x): x is string => Boolean(x)),
      )) {
        const name =
          items.find((i) => i.entitlementId === id)?.entitlementName ?? id;
        tally.set(id, { name, count: (tally.get(id)?.count ?? 0) + 1 });
      }
    }
    const best = [...tally.entries()].sort(
      (a, b) => b[1].count - a[1].count,
    )[0];
    if (!best) return picks;
    picks.push({ itemId: best[0], name: best[1].name, count: best[1].count });
    items = items.filter((i) => i.entitlementId !== best[0]);
  }
  return picks;
}

/**
 * The SoD policies a request breaks (BR-SOD), in one callout; the details open in a drawer. The suggested
 * fix is an outlined card inside it (SuggestedRemovalsCard). It warns and never blocks: the approver sees the same violations.
 */
export function RequestSodViolations({
  conflicts,
  onRemove,
  removals,
  onSelectRemovals,
  focusItemId = null,
  onFocusItem,
}: {
  conflicts: RequestSodConflict[];
  /** Removes requested items. Leave out to show the violations read-only. */
  onRemove?: (itemIds: string[]) => void;
  /** The suggested fix. Leave out where the request cannot change, as on the preview. */
  removals?: SodRemoval[];
  /** Selects the suggested items in the request's table, whose selection bar removes them. */
  onSelectRemovals?: (itemIds: string[]) => void;
  /** A requested item whose violation to show: opens the drawer with that item's policies expanded. */
  focusItemId?: string | null;
  /** Clears `focusItemId` when the drawer closes. */
  onFocusItem?: (itemId: string | null) => void;
}) {
  const [open, setOpen] = React.useState(false);
  if (!conflicts.length) return null;

  return (
    <section
      role="status"
      aria-label="SoD policy violations"
      className="flex flex-col gap-3"
    >
      <InfoBanner
        tone="danger"
        layout="stacked"
        icon={GppMaybeOutlined}
        title={`SoD Policy Violations (${conflicts.length})`}
        description={`This request breaks ${conflicts.length === 1 ? "1 SoD policy" : `${conflicts.length} SoD policies`}. You can still submit it; the approver reviews each violation before deciding.`}
        // View Violations under the copy, then the suggested fix in its own outlined card.
        details={
          <div className="flex flex-col items-start gap-3 pt-1.5">
            <TextAction onClick={() => setOpen(true)}>
              View Violations
            </TextAction>
            {removals?.length && onSelectRemovals ? (
              <SuggestedRemovalsCard
                removals={removals}
                conflicts={conflicts}
                onSelect={onSelectRemovals}
              />
            ) : null}
          </div>
        }
      />

      <SodViolationsDrawer
        open={open || focusItemId != null}
        conflicts={conflicts}
        onRemove={onRemove}
        focusItemId={focusItemId}
        onClose={() => {
          setOpen(false);
          onFocusItem?.(null);
        }}
      />
    </section>
  );
}

/**
 * The suggested fix, as an outlined card inside the SoD Policy Violations banner: what it clears, an info tip
 * naming the items, and one Select link that ticks them in the request's table, whose selection bar
 * removes them. Rows carry no mark of their own.
 */
export function SuggestedRemovalsCard({
  removals,
  conflicts,
  onSelect,
}: {
  removals: SodRemoval[];
  conflicts: RequestSodConflict[];
  onSelect: (itemIds: string[]) => void;
}) {
  if (!removals.length || !conflicts.length) return null;
  const appOf = (itemId: string) =>
    conflicts.flatMap((c) => c.access).find((a) => a.itemId === itemId)
      ?.applicationName;
  const what =
    removals.length === 1
      ? "Removing 1 entitlement"
      : `Removing ${removals.length} entitlements`;
  const clears =
    conflicts.length === 1
      ? "the violation"
      : conflicts.length === 2
        ? "both violations"
        : "every violation";
  return (
    // An outlined row on the banner, with a control's small radius rather than a card's.
    <div className="w-full rounded-md border border-border bg-surface px-3 py-2">
      <div className="flex items-center gap-2">
        <AutoAwesomeOutlined
          sx={{ fontSize: 16 }}
          className="shrink-0 text-icon-subtle"
          aria-hidden
        />
        <span className="min-w-0 truncate text-body-sm-medium text-text-primary">
          {`Smart suggestion: ${what.toLowerCase()} resolves ${clears}`}
        </span>
        <InfoTip
          label="Suggested removals"
          content={
            // Laid out like the other info cards (AccessDetailsCard): a header, a rule, padded rows.
            <div className="w-[260px] text-left">
              <p className="px-3.5 pb-2.5 pt-3 text-body-sm-strong text-text-primary">
                Suggested Removals
              </p>
              <ul className="space-y-2.5 border-t border-border-subtle px-3.5 py-3">
                {removals.map((r) => (
                  <li key={r.itemId} className="min-w-0">
                    <p className="truncate text-body-sm-medium text-text-primary">
                      {r.name}
                    </p>
                    {appOf(r.itemId) ? (
                      <p className="truncate text-caption text-text-secondary">
                        {appOf(r.itemId)}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </div>
          }
        />
        <span className="ml-auto shrink-0">
          <TextAction onClick={() => onSelect(removals.map((r) => r.itemId))}>
            Select to Remove
          </TextAction>
        </span>
      </div>
    </div>
  );
}

/**
 * A requested row's SoD Policy Violation chip, with an info button that opens the violations drawer on
 * the policies this item breaks.
 */
export function RowViolationChip({
  name,
  onOpen,
  truncate = false,
}: {
  name: string;
  onOpen: () => void;
  /** Shrinks the chip's label to an ellipsis when the row is tight, keeping the ⓘ. */
  truncate?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center ${truncate ? "min-w-0" : "shrink-0"}`}
    >
      <StatusChip
        intent="danger"
        dot={false}
        label="SoD Policy Violation"
        truncate={truncate}
      />
      {/* Opens the drawer: a control, so link blue, not the grey hover-tip ⓘ (as on Campaign Outcome). */}
      <Tooltip title="View Violated Policies">
        <button
          type="button"
          aria-label={`View the SoD policies ${name} violates`}
          onClick={(e) => {
            e.stopPropagation();
            onOpen();
          }}
          className="ml-1 inline-grid shrink-0 place-items-center rounded-full text-text-link transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          <InfoOutlined sx={{ fontSize: 14 }} />
        </button>
      </Tooltip>
    </span>
  );
}

/** Every combination a ruleset forbids: AND joins its children's combinations, OR lists them side by side. */
function combinations(node: SodRuleNode): SodAccessRef[][] {
  if (node.kind === "access") return [[node]];
  const parts = node.children.map(combinations).filter((c) => c.length);
  if (!parts.length) return [];
  if (node.combinator === "OR") return parts.flat();
  return parts.reduce<SodAccessRef[][]>(
    (acc, part) => acc.flatMap((a) => part.map((b) => [...a, ...b])),
    [[]],
  );
}

const keyOf = (app: string | undefined, name: string) => `${app ?? ""}/${name}`;

/**
 * One violated policy as an accordion: the header carries its name, description, severity and rule count;
 * opened, it shows each rule this request breaks as a card under its code, as the SoD resolution
 * workspace numbers them (SOD-FIN-01).
 */
/** Where one side of a rule comes from: this request, an extension in it, a requested role, or access already held. */
type AccessSource = "requested" | "extended" | "held";

function sourceOf(a: ConflictingAccess | undefined): AccessSource {
  if (!a?.itemId) return "held";
  return a.extended ? "extended" : "requested";
}

/** The tag on access the drawer's subject adds: "Requested" on a request, "Granted" on an out-of-band change. */
const AddedLabel = React.createContext("Requested");

/** The tag on a rule's access, in the request table's colors: New Access blue, Extension amber. */
function SourceTag({ access }: { access: ConflictingAccess | undefined }) {
  const added = React.useContext(AddedLabel);
  const source = sourceOf(access);
  if (source === "held")
    return <StatusChip intent="neutral" dot={false} label="Already Held" />;
  if (source === "extended")
    return <StatusChip intent="caution" dot={false} label="Extension" />;
  return (
    <StatusChip
      intent="info"
      dot={false}
      label={access?.roleName ? `Through ${access.roleName}` : added}
    />
  );
}

function ViolatedPolicy({
  conflict,
  defaultOpen,
}: {
  conflict: RequestSodConflict;
  defaultOpen?: boolean;
}) {
  const policy = getSodPolicy(conflict.policyId);
  const ruleset = getActiveRuleset(conflict.policyId);
  const has = new Set(
    conflict.access.map((a) => keyOf(a.applicationName, a.name)),
  );
  const accessOf = (ref: SodAccessRef) =>
    conflict.access.find(
      (a) => keyOf(a.applicationName, a.name) === keyOf(ref.appName, ref.name),
    );
  const rules = (ruleset ? combinations(ruleset.root) : [])
    .map((combo, i) => ({ combo, code: sodRuleCode(conflict.policyId, i + 1) }))
    .filter(({ combo }) =>
      combo.every((ref) => has.has(keyOf(ref.appName, ref.name))),
    );
  return (
    <Accordion
      title={conflict.policyName}
      lead={<Avatar name={conflict.policyName} size="sm" kind="entity" />}
      description={policy?.description}
      titleAdornment={
        policy ? <SeverityChip severity={policy.severity} /> : undefined
      }
      summary={
        <span className="tabular-nums">
          {rules.length} {rules.length === 1 ? "Rule" : "Rules"} Violated
        </span>
      }
      defaultOpen={defaultOpen}
    >
      <div className="flex flex-col gap-4">
        <div className="flex flex-col gap-3">
          {rules.map(({ combo, code }) => (
            <Card key={code} padding="sm">
              <div className="mb-2 text-caption font-emphasis text-text-primary">
                {code}
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                {combo.map((ref, j) => (
                  <React.Fragment key={ref.id}>
                    {j > 0 && (
                      <span className="text-caption-strong text-text-tertiary">
                        AND
                      </span>
                    )}
                    <AccessChip
                      appName={ref.appName ?? "Technical Role"}
                      name={ref.name}
                      type={
                        ref.accessType === "technicalRole"
                          ? "technicalRole"
                          : undefined
                      }
                    >
                      <SourceTag access={accessOf(ref)} />
                    </AccessChip>
                  </React.Fragment>
                ))}
              </div>
            </Card>
          ))}
        </div>
      </div>
    </Accordion>
  );
}

type EntRow = ConflictingAccess & { id: string; policies: string[] };

/**
 * Every violation of the request in one drawer: the violated policies with their details and rules, and
 * the entitlements involved, each with the policies it breaks. On the items step the entitlements can be
 * removed, one at a time, in bulk, or as the suggested fix.
 */
export function SodViolationsDrawer({
  open,
  conflicts,
  onRemove,
  focusItemId,
  onClose,
  subtitle = "With this request, one person would hold access these policies keep apart.",
  addedLabel = "Requested",
}: {
  open: boolean;
  conflicts: RequestSodConflict[];
  /** What brings the violations, for a subject other than a request. */
  subtitle?: string;
  /** The tag on the access the subject adds. */
  addedLabel?: string;
  onRemove?: (itemIds: string[]) => void;
  /** Opens with the policies this item breaks expanded. */
  focusItemId?: string | null;
  onClose: () => void;
}) {
  const [tab, setTab] = React.useState<"policies" | "entitlements">("policies");
  const [picked, setPicked] = React.useState<string[]>([]);
  React.useEffect(() => {
    if (open) {
      setTab("policies");
      setPicked([]);
    }
  }, [open]);
  // The last removal clears every violation: nothing is left to show.
  React.useEffect(() => {
    if (open && !conflicts.length) onClose();
  }, [open, conflicts.length, onClose]);

  const rows = React.useMemo(() => {
    const byKey = new Map<string, EntRow>();
    for (const c of conflicts) {
      for (const a of c.access) {
        const id = keyOf(a.applicationName, a.name);
        const row = byKey.get(id) ?? { ...a, id, policies: [] };
        row.policies.push(c.policyName);
        byKey.set(id, row);
      }
    }
    // Only what this request adds: access already held, or bundled in a requested role, cannot be removed here.
    return [...byKey.values()].filter((a) => a.itemId && !a.roleName);
  }, [conflicts]);

  const pickedItems = rows
    .filter((a) => picked.includes(a.id))
    .map((a) => a.itemId!);
  const tabs = [
    {
      value: "policies" as const,
      label: `Violated Policies (${conflicts.length})`,
    },
    {
      value: "entitlements" as const,
      // Named for what the tab is for: taking conflicting entitlements out of the request.
      label: `Remove from Request to Resolve (${rows.length})`,
    },
  ];

  const columns: Column<EntRow>[] = [
    {
      id: "name",
      header: "Entitlement",
      width: 280,
      render: (a) => {
        const info = sodAccess.find(
          (x) => x.name === a.name && x.appName === a.applicationName,
        );
        return (
          <span className="flex min-w-0 items-center gap-2.5">
            <EntityAvatar kind="entitlement" name={a.name} />
            <EntitlementNameWithInfo
              id={info?.id ?? a.id}
              name={a.name}
              appId={info?.appId}
              appName={a.applicationName}
              description={info?.description}
              risk={info?.risk}
              insideControl
            />
          </span>
        );
      },
    },
    {
      id: "app",
      header: "Application",
      width: 200,
      render: (a) => <ApplicationCell name={a.applicationName} />,
    },
    {
      id: "policies",
      header: "Violated Policy",
      wrap: true,
      render: (a) => (
        <span className="text-body-sm text-text-primary">
          {a.policies.join(", ")}
        </span>
      ),
    },
    ...(onRemove
      ? [
          {
            id: "actions",
            header: "Actions",
            width: 88,
            align: "right" as const,
            // The same remove icon as the items table behind the drawer.
            render: (a: EntRow) => (
              <Tooltip title={`Remove ${a.name}`}>
                <button
                  type="button"
                  aria-label={`Remove ${a.name}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onRemove([a.itemId!]);
                  }}
                  className="rounded-md p-1 text-icon-subtle transition-colors hover:bg-[var(--ds-color-status-danger-subtle)] hover:text-[var(--ds-color-status-danger-fg)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                >
                  <DeleteOutline sx={{ fontSize: 18 }} />
                </button>
              </Tooltip>
            ),
          },
        ]
      : []),
  ];

  return (
    <Drawer
      open={open}
      onClose={onClose}
      title={`SoD Policy Violations (${conflicts.length})`}
      subtitle={subtitle}
      icon={
        <PolicyOutlined
          sx={{ fontSize: 22, color: "var(--ds-color-status-danger-fg)" }}
        />
      }
      width={900}
      footer={
        <Button variant="secondary" onClick={onClose}>
          Close
        </Button>
      }
    >
      <AddedLabel.Provider value={addedLabel}>
        {/* Read-only (the preview): the policies alone. The entitlements tab is where they are removed. */}
        {onRemove ? (
          <SegmentedControl
            variant="compact"
            ariaLabel="Violation details"
            value={tab}
            onChange={setTab}
            options={tabs}
          />
        ) : null}

        {tab === "policies" || !onRemove ? (
          conflicts.map((c) => (
            <ViolatedPolicy
              // Keyed on the focus too, so opening from another row expands that row's policies.
              key={`${c.policyId}:${focusItemId ?? ""}`}
              conflict={c}
              defaultOpen={
                Boolean(focusItemId) &&
                c.access.some((a) => a.itemId === focusItemId)
              }
            />
          ))
        ) : (
          <>
            <DataTable
              rows={rows}
              columns={columns}
              selectable={Boolean(onRemove)}
              selectedIds={picked}
              onSelectionChange={setPicked}
              selectionToolbar={
                <Button
                  variant="tertiary"
                  size="sm"
                  startIcon={<DeleteOutline />}
                  onClick={() => onRemove?.(pickedItems)}
                >
                  Remove
                </Button>
              }
            />
          </>
        )}
      </AddedLabel.Provider>
    </Drawer>
  );
}
