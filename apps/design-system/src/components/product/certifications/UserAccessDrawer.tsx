"use client";

import * as React from "react";
import ChevronRight from "@mui/icons-material/ChevronRight";
import PlaylistAddCheckOutlined from "@mui/icons-material/PlaylistAddCheckOutlined";
import SearchOutlined from "@mui/icons-material/SearchOutlined";
import {
  AppIcon,
  Avatar,
  Button,
  Checkbox,
  Drawer,
  EmptyState,
  IdentityCell,
  InfoTip,
  Input,
  Tooltip,
} from "@ds/components";
import { appTypeOf } from "@/components/product/directory/appResources";
import type { OwnerDecision } from "@/data/entitlement-owner-review";
import {
  decisionOf,
  settledBy,
  type AccessItem,
  type Decisions,
  type UserAccess,
} from "@/data/user-access-items";
import { TYPE_ICON, typeLabel } from "./accessReviewParts";
import { AccessReviewPane, canSubmit } from "./AccessReviewPane";
import {
  DecisionChip,
  DecisionMark,
  EMPTY_DRAFT,
  type DecisionDraft,
} from "./ReviewParts";
import { ReviewListItem } from "./ReviewShell";


/**
 * One way a person was given access, as the review table lists it: a role, decided as a whole, or an
 * account in an application with what sits on it (entitlements and licenses).
 */
export interface AccessGroup {
  id: string;
  kind: "role" | "application";
  name: string;
  applicationId?: string;
  /** The account, for an application. */
  accountName?: string;
  items: AccessItem[];
}

/** Roles first, then each account with its entitlements and licenses, in the order the data lists them. */
export function groupsOf(access: UserAccess): AccessGroup[] {
  const groups: AccessGroup[] = access.items
    .filter((i) => i.roleId)
    .map((i) => ({ id: i.id, kind: "role", name: i.name, items: [i] }));
  const byAccount = new Map<string, AccessGroup>();
  for (const i of access.items) {
    if (i.roleId || !i.accountId) continue;
    const g = byAccount.get(i.accountId) ?? {
      id: i.accountId,
      kind: "application" as const,
      name: i.applicationName ?? "",
      applicationId: i.applicationId,
      accountName: i.accountName,
      items: [],
    };
    g.items.push(i);
    byAccount.set(i.accountId, g);
  }
  return [...groups, ...byAccount.values()];
}

/** Still waiting on the reviewer: decidable, not decided, not removed with its account. */
export const isOpen = (access: UserAccess, d: Decisions) => (i: AccessItem) =>
  i.decidable && !decisionOf(access, i, d);

/** How much an item needs a look: its risk, or for an account or license a long time without use. */
export const worryOf = (i: AccessItem) =>
  i.risk ?? ((i.inactiveDays ?? 0) >= 90 ? 70 : 0);

/** Where a group's drawer opens: its riskiest item still open, else its first. */
export function startOf(
  access: UserAccess,
  d: Decisions,
  group: AccessGroup,
): string {
  const open = group.items
    .filter(isOpen(access, d))
    .sort((a, b) => worryOf(b) - worryOf(a));
  return (open[0] ?? group.items[0]).id;
}

/** Restores what was saved on an item, so reopening it shows the decision made. */
function draftOf(d: Decisions, id: string): DecisionDraft {
  const saved = d[id];
  return saved
    ? {
        ...EMPTY_DRAFT,
        decision: saved.decision,
        justification: saved.comment ?? "",
        reassignTo: saved.reassignedTo?.id ?? "",
        validUntil: saved.validUntil ?? "",
      }
    : EMPTY_DRAFT;
}

/**
 * Everything one person holds, in one drawer: the list on the left follows how it was granted (roles,
 * then each application's account with what sits on it), the item on the right with why it stands out
 * and the decision. Save and Next walks every open item, across applications, without closing.
 */
export function UserAccessDrawer({
  access,
  name,
  startId,
  decisions,
  locked,
  options,
  people,
  campaignEnd,
  onDecide,
  onClose,
  flag,
}: {
  access: UserAccess;
  /** Whose access it is. */
  name: string;
  startId: string;
  decisions: Decisions;
  locked: boolean;
  options: OwnerDecision[];
  people: { id: string; name: string; email?: string }[];
  campaignEnd: string;
  onDecide: (ids: string[], draft: DecisionDraft) => void;
  onClose: () => void;
  /** A mark about the person beside the progress, such as an open SoD policy violation. */
  flag?: React.ReactNode;
}) {
  const groups = React.useMemo(() => groupsOf(access), [access]);
  const flat = groups.flatMap((g) => g.items);
  const [activeId, setActiveId] = React.useState(startId);
  const [draft, setDraft] = React.useState<DecisionDraft>(() =>
    draftOf(decisions, startId),
  );
  const [search, setSearch] = React.useState("");
  /** Bulk Action: rows get checkboxes, and one decision goes to every checked item. */
  const [bulk, setBulk] = React.useState(false);
  const [checked, setChecked] = React.useState<string[]>([]);
  const active = flat.find((i) => i.id === activeId) ?? flat[0];

  const go = (id: string) => {
    setActiveId(id);
    setDraft(draftOf(decisions, id));
  };

  const open = isOpen(access, decisions);
  const decided =
    flat.filter((i) => i.decidable).length - flat.filter(open).length;
  const total = flat.filter((i) => i.decidable).length;
  // What is left once this decision is saved: rejecting an account settles what sits on it too.
  const leftAfter = (i: AccessItem) =>
    open(i) &&
    i.id !== active.id &&
    !(draft.decision === "reject" && i.parentId === active.id);
  const at = flat.indexOf(active);
  const next = [...flat.slice(at + 1), ...flat.slice(0, at)].find(leftAfter);
  // What a bulk decision can go to: decidable, and not already removed with its account.
  const selectable = (i: AccessItem) =>
    i.decidable && !settledBy(access, i, decisions);
  const canSave =
    !locked &&
    canSubmit(draft) &&
    (bulk
      ? checked.length > 0
      : active.decidable && !settledBy(access, active, decisions));

  const toggleBulk = () => {
    setBulk(!bulk);
    setChecked([]);
    setDraft(bulk ? draftOf(decisions, active.id) : EMPTY_DRAFT);
  };

  const save = (andNext: boolean) => {
    if (!canSave) return;
    if (bulk) {
      onDecide(checked, draft);
      setChecked([]);
      setDraft(EMPTY_DRAFT);
      return;
    }
    onDecide([active.id], draft);
    if (!andNext) return;
    if (next) {
      setActiveId(next.id);
      setDraft(draftOf(decisions, next.id));
    } else onClose();
  };

  const q = search.trim().toLowerCase();
  const matches = (i: AccessItem) =>
    !q ||
    [i.name, i.applicationName ?? "", typeLabel(i.type)]
      .join(" ")
      .toLowerCase()
      .includes(q);
  const shownGroups = groups
    .map((g) => ({ ...g, items: g.items.filter(matches) }))
    .filter((g) => g.items.length > 0);
  const shownSelectable = shownGroups
    .flatMap((g) => g.items)
    .filter(selectable);
  const allChecked =
    shownSelectable.length > 0 &&
    shownSelectable.every((i) => checked.includes(i.id));
  const roles = shownGroups.filter((g) => g.kind === "role");
  const apps = shownGroups.filter((g) => g.kind === "application");

  const row = (i: AccessItem) => {
    const settled = settledBy(access, i, decisions);
    return (
      <li key={i.id}>
        <ReviewListItem
          active={!bulk && i.id === active.id}
          // Application, then its accounts, then what sits on each account.
          indent={i.roleId ? false : i.type === "account" ? true : 2}
          disabled={bulk && !selectable(i)}
          onClick={() =>
            bulk
              ? setChecked(
                  checked.includes(i.id)
                    ? checked.filter((x) => x !== i.id)
                    : [...checked, i.id],
                )
              : go(i.id)
          }
        >
          {bulk && <Checkbox checked={checked.includes(i.id)} presentational />}
          <span
            className="inline-flex shrink-0 text-icon [&_svg]:!text-[18px]"
            aria-hidden
          >
            {TYPE_ICON[i.type]}
          </span>
          <span className="min-w-0 flex-1 truncate text-body-sm text-text-primary">
            {i.name}
          </span>
          {i.decidable ? (
            <DecisionMark
              decision={settled ? "reject" : decisionOf(access, i, decisions)}
            />
          ) : (
            <span className="shrink-0 text-caption text-text-secondary">
              Follows Roles
            </span>
          )}
        </ReviewListItem>
      </li>
    );
  };

  const footer = locked ? (
    <div className="flex justify-end">
      <Button variant="secondary" onClick={onClose}>
        Close
      </Button>
    </div>
  ) : bulk ? (
    <div className="flex justify-end">
      <Button disabled={!canSave} onClick={() => save(false)}>
        {checked.length > 0
          ? `Apply to ${checked.length} Item${checked.length === 1 ? "" : "s"}`
          : "Apply"}
      </Button>
    </div>
  ) : (
    <div className="flex items-center justify-end gap-3">
      <div className="flex shrink-0 items-center gap-2">
        <Button
          variant="secondary"
          disabled={!canSave}
          onClick={() => save(false)}
        >
          Save
        </Button>
        <Button
          disabled={!canSave}
          endIcon={next ? <ChevronRight /> : undefined}
          onClick={() => save(true)}
        >
          {next ? "Save and Next" : "Save and Close"}
        </Button>
      </div>
    </div>
  );

  return (
    <Drawer
      open
      onClose={onClose}
      width={1040}
      disablePadding
      icon={<Avatar name={name} size="xs" kind="person" />}
      title={name}
      subtitle={
        flag ? (
          <span className="inline-flex flex-wrap items-center gap-2">
            {`${decided} of ${total} decided`}
            {flag}
          </span>
        ) : (
          `${decided} of ${total} decided`
        )
      }
      footer={footer}
    >
      <div className="flex h-full min-h-0">
        <aside className="flex w-[340px] shrink-0 flex-col border-r border-border">
          <div className="shrink-0 border-b border-border-subtle p-4">
            <div className="flex items-center gap-2">
              <div className="min-w-0 flex-1">
                <Input
                  size="sm"
                  placeholder="Search access e.g. GitHub"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                  aria-label="Search Access"
                />
              </div>
              {!locked && (
                <Tooltip title={bulk ? "Exit Bulk Action" : "Bulk Action"}>
                  <Button
                    variant="secondary"
                    size="sm"
                    iconOnly
                    aria-pressed={bulk}
                    aria-label="Bulk Action"
                    onClick={toggleBulk}
                  >
                    <PlaylistAddCheckOutlined sx={{ fontSize: 18 }} />
                  </Button>
                </Tooltip>
              )}
            </div>
            {bulk && (
              <div className="mt-3">
                <Checkbox
                  checked={allChecked}
                  indeterminate={
                    !allChecked &&
                    shownSelectable.some((i) => checked.includes(i.id))
                  }
                  onChange={(v) =>
                    setChecked(v ? shownSelectable.map((i) => i.id) : [])
                  }
                  label="Select All"
                />
              </div>
            )}
          </div>
          <div className="ds-scroll min-h-0 flex-1 space-y-4 overflow-y-auto p-2">
            {roles.length > 0 && (
              <section>
                <h3 className="px-2.5 pb-1 pt-1 text-caption-medium text-text-secondary">
                  Roles
                </h3>
                <ul className="space-y-0.5">
                  {roles.flatMap((g) => g.items).map(row)}
                </ul>
              </section>
            )}
            {apps.length > 0 && (
              <section>
                <h3 className="px-2.5 pb-1 pt-1 text-caption-medium text-text-secondary">
                  Applications
                </h3>
                <ul className="space-y-0.5">
                  {/* One heading per application, since an application can hold several accounts. */}
                  {[
                    ...new Set(apps.map((g) => g.applicationId ?? g.name)),
                  ].flatMap((appKey) => {
                    const accounts = apps.filter(
                      (g) => (g.applicationId ?? g.name) === appKey,
                    );
                    const app = accounts[0];
                    return [
                      <li
                        key={`app:${appKey}`}
                        className="flex items-center gap-2.5 px-2.5 py-2 text-body-sm-medium text-text-primary"
                      >
                        {/* The bare logo, as in a filter option: an 18px tile rounds off to a circle. */}
                        <AppIcon
                          app={app.name}
                          logoFrom={
                            app.applicationId
                              ? appTypeOf(app.applicationId)
                              : undefined
                          }
                          size={18}
                          variant="plain"
                        />
                        <span className="min-w-0 flex-1 truncate">
                          {app.name}
                        </span>
                      </li>,
                      ...accounts.flatMap((g) => g.items.map(row)),
                    ];
                  })}
                </ul>
              </section>
            )}
            {shownGroups.length === 0 && (
              <p className="px-2.5 py-2 text-body-sm text-text-secondary">
                Nothing matches this search.
              </p>
            )}
          </div>
        </aside>

        <section className="ds-scroll min-w-0 flex-1 space-y-5 overflow-y-auto p-5">
          {bulk && checked.length === 0 ? (
            <div className="grid h-full place-items-center">
              <EmptyState
                icon={<PlaylistAddCheckOutlined />}
                title="Select Items"
                description="Select items on the left to make one decision for all of them."
                size="md"
              />
            </div>
          ) : bulk ? (
            <>
              <h3 className="text-h5 text-text-primary">
                {`${checked.length} Item${checked.length === 1 ? "" : "s"} Selected`}
              </h3>
              <AccessReviewPane
                access={access}
                items={flat.filter((i) => checked.includes(i.id))}
                decisions={decisions}
                draft={draft}
                locked={locked}
                options={options}
                people={people}
                campaignEnd={campaignEnd}
                onDraft={setDraft}
                onOpenRole={() => undefined}
              />
            </>
          ) : (
            <>
              <div className="flex items-start justify-between gap-3">
                <IdentityCell
                  kind="entity"
                  name={active.name}
                  email={[
                    typeLabel(active.type),
                    active.applicationName,
                    active.type === "entitlement" || active.type === "license"
                      ? `Account ${active.accountName}`
                      : undefined,
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                  nameAdornment={
                    active.description ? (
                      <InfoTip
                        label={`About ${active.name}`}
                        content={active.description}
                      />
                    ) : undefined
                  }
                />
                {active.decidable && (
                  <DecisionChip
                    decision={
                      settledBy(access, active, decisions)
                        ? "reject"
                        : decisionOf(access, active, decisions)
                    }
                  />
                )}
              </div>
              <AccessReviewPane
                access={access}
                items={[active]}
                decisions={decisions}
                draft={draft}
                locked={locked}
                options={options}
                people={people}
                campaignEnd={campaignEnd}
                onDraft={setDraft}
                onOpenRole={(roleId) => {
                  const role = flat.find((i) => i.roleId === roleId);
                  if (role) go(role.id);
                }}
              />
            </>
          )}
        </section>
      </div>
    </Drawer>
  );
}
