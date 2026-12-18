"use client";

/**
 * Which changes made outside IGA need review: a row per change type with Needs Detection and
 * (attribute changes only) the attributes watched. Select rows to change several at once. Who
 * reviews them is set apart, in ReviewerFields.
 *
 * Shared by one application's review setup and a Provisioning Policy's Out-of-Band Review. A policy
 * also names reviewers for each kind of change (PDR-0017), one row or several at once. Controlled:
 * the caller owns the rules and decides when they are saved.
 */
import * as React from "react";
import RuleOutlined from "@mui/icons-material/RuleOutlined";
import DoneAllOutlined from "@mui/icons-material/DoneAllOutlined";
import TuneOutlined from "@mui/icons-material/TuneOutlined";
import AssignmentIndOutlined from "@mui/icons-material/AssignmentIndOutlined";
import GroupAddOutlined from "@mui/icons-material/GroupAddOutlined";
import RestartAltOutlined from "@mui/icons-material/RestartAltOutlined";
import SwapHorizOutlined from "@mui/icons-material/SwapHorizOutlined";
import {
  Button,
  ChipPicker,
  DataTable,
  IdentityCell,
  Modal,
  MultiSelect,
  Radio,
  Section,
  StatusChip,
  Switch,
  TableSelectDrawer,
  type Column,
} from "@ds/components";
import { listGovernanceTeamRows, listUserIdentities } from "@/data/directory";
import { EVENT_KINDS, type EventKind } from "@/data/connection-events";
import {
  OOB_CHANGE_TYPES,
  OOB_RECIPIENTS,
  OOB_SUBJECT_EVENT,
  recipientUnavailable,
  type OobChangeType,
  type OobNotifyRule,
  type OobReviewRules,
  type WatchableAttribute,
} from "@/data/out-of-band";

type Row = (typeof OOB_CHANGE_TYPES)[number];

const oobLabel = (t: OobChangeType) =>
  OOB_CHANGE_TYPES.find((m) => m.id === t)?.changeLabel ?? t;

const ROLE_DESCRIPTION: Record<string, string> = {
  applicationOwner: "Owns the application the change was made in.",
  entitlementOwner: "Owns the entitlement granted or revoked.",
  userManager: "Manages the person whose account changed.",
};

const typesOf = (ids: string[]) => ids as OobChangeType[];

type Rules = Omit<OobReviewRules, "reviewers">;
type Reviewers = Record<OobChangeType, OobNotifyRule>;

/** Reviewers for each kind of change: a policy's, with the Default Policy's behind an empty row. */
export interface PerTypeReviewers {
  value: Reviewers;
  onChange: (next: Reviewers) => void;
  /** The Default Policy's reviewers, named on a row that has nobody of its own. */
  fallback?: Reviewers;
  /** On the Default Policy itself: every reviewed kind needs someone. */
  isDefault?: boolean;
}

/** A reviewer as one id: a role, a governance team or a user identity. */
const ROLE = (r: string) => `role:${r}`;
const toIds = (r: OobNotifyRule) => [
  ...OOB_RECIPIENTS.filter((x) => r[x.id]).map((x) => ROLE(x.id)),
  ...r.teamIds,
  ...r.userIds,
];

interface ReviewerEdit {
  mode: "one" | "add" | "replace";
  types: OobChangeType[];
  selectedIds: string[];
}

const EDIT_COPY = {
  one: { title: "Select Reviewers", verb: "Apply" },
  add: { title: "Add Reviewers", verb: "Add" },
  replace: { title: "Replace Reviewers", verb: "Replace" },
};

export function OutOfBandReviewTable<R extends Rules>({
  value: draft,
  onChange,
  attributes,
  eventState,
  reviewers,
  fillHeight = false,
}: {
  value: R;
  onChange: (rules: R) => void;
  /** A policy's reviewers for each kind of change. Adds the Reviewers column and its bulk actions. */
  reviewers?: PerTypeReviewers;
  /** The attributes a change can be watched on. */
  attributes: WatchableAttribute[];
  /** For one application: whether the fetch that finds a change runs. Adds the Event Type column. */
  eventState?: (kind: EventKind) => "on" | "off" | "none";
  /** Fills its container, with the footer pinned. The container needs a definite height. */
  fillHeight?: boolean;
}) {
  const setDraft = (change: (d: R) => R) => onChange(change(draft));
  const [selected, setSelected] = React.useState<string[]>([]);
  const [attributeEdit, setAttributeEdit] = React.useState<{
    watch: "all" | "selected";
    watchedAttributes: string[];
  } | null>(null);

  const attributeLabel = React.useMemo(
    () => new Map(attributes.map((a) => [a.id, a.label])),
    [attributes],
  );
  // Turning attribute changes on watches every attribute; Custom is a narrowing the admin opts into.
  const setReview = (types: OobChangeType[], on: boolean) =>
    setDraft((d) => ({
      ...d,
      detect: { ...d.detect, ...Object.fromEntries(types.map((t) => [t, on])) },
      watch:
        on &&
        types.includes("attribute-changed") &&
        !d.detect["attribute-changed"]
          ? "all"
          : d.watch,
    }));

  /* Reviewers, for a policy. */
  const teams = React.useMemo(
    () => (reviewers ? listGovernanceTeamRows() : []),
    [reviewers],
  );
  const users = React.useMemo(
    () => (reviewers ? listUserIdentities() : []),
    [reviewers],
  );
  const [reviewerEdit, setReviewerEdit] = React.useState<ReviewerEdit | null>(
    null,
  );
  // The drawer slides out after closing, so it keeps its last words until then.
  const [lastEdit, setLastEdit] = React.useState<ReviewerEdit>({
    mode: "one",
    types: [],
    selectedIds: [],
  });
  const openEdit = (e: ReviewerEdit) => {
    setReviewerEdit(e);
    setLastEdit(e);
  };
  const reviewerName = (id: string) =>
    OOB_RECIPIENTS.find((x) => ROLE(x.id) === id)?.label ??
    teams.find((t) => t.id === id)?.name ??
    users.find((u) => u.id === id)?.name ??
    id;
  const fromIds = (ids: string[]): OobNotifyRule => ({
    applicationOwner: ids.includes(ROLE("applicationOwner")),
    entitlementOwner: ids.includes(ROLE("entitlementOwner")),
    userManager: ids.includes(ROLE("userManager")),
    teamIds: ids.filter((id) => teams.some((t) => t.id === id)),
    userIds: ids.filter((id) => users.some((u) => u.id === id)),
  });
  const applyReviewers = (ids: string[]) => {
    if (!reviewers) return;
    const changes = Object.fromEntries(
      lastEdit.types.map((t) => {
        const keep = lastEdit.mode === "add" ? toIds(reviewers.value[t]) : [];
        // A role that cannot review this kind of change is left off it.
        const allowed = [...new Set([...keep, ...ids])].filter((id) => {
          const role = OOB_RECIPIENTS.find((x) => ROLE(x.id) === id);
          return !role || !recipientUnavailable(t, role.id);
        });
        return [t, fromIds(allowed)];
      }),
    );
    reviewers.onChange({ ...reviewers.value, ...changes });
    setReviewerEdit(null);
    if (lastEdit.mode !== "one") setSelected([]);
  };
  // A role is offered when it can review at least one of the kinds chosen; the subtitle says where it cannot.
  const editTypes = lastEdit.types;
  const roleOptions = OOB_RECIPIENTS.filter((r) =>
    editTypes.some((t) => !recipientUnavailable(t, r.id)),
  );
  const partialRoles = roleOptions.filter((r) =>
    editTypes.some((t) => recipientUnavailable(t, r.id)),
  );
  const editScope =
    editTypes.length === 1
      ? oobLabel(editTypes[0])
      : `${editTypes.length} kinds of change`;
  const editSubtitle = [
    lastEdit.mode === "one"
      ? `Everyone chosen reviews ${editScope}, and the first decision closes it.`
      : lastEdit.mode === "add"
        ? `Added to ${editScope}, keeping everyone named there.`
        : `Replaces everyone named on ${editScope} now.`,
    partialRoles.length
      ? `${partialRoles.map((r) => r.label).join(" and ")} only review${partialRoles.length === 1 ? "s" : ""} the kinds that have one.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

  const columns: Column<Row>[] = [
    {
      id: "change",
      header: "Task",
      wrap: true,
      render: (t) => (
        <IdentityCell
          name={t.changeLabel}
          email={t.description}
          kind="entity"
        />
      ),
    },
    {
      id: "review",
      header: "Needs Detection",
      width: 156,
      render: (t) => (
        <Switch
          checked={draft.detect[t.id]}
          onChange={(_, v) => setReview([t.id], v)}
          inputProps={{ "aria-label": `${t.changeLabel} needs detection` }}
        />
      ),
    },
    {
      id: "attributes",
      header: "Attributes",
      width: 180,
      render: (t) => {
        if (t.id !== "attribute-changed" || !draft.detect[t.id])
          return <span className="text-text-tertiary">—</span>;
        const items =
          draft.watch === "all"
            ? [{ id: "all", name: `All Attributes (${attributes.length})` }]
            : draft.watchedAttributes.map((id) => ({
                id,
                name: attributeLabel.get(id) ?? id,
              }));
        return (
          <ChipPicker
            compact
            items={items}
            addLabel="Select Attributes"
            editLabel={`Attributes to watch: ${items.map((i) => i.name).join(", ")}. Edit.`}
            onClick={() =>
              setAttributeEdit({
                watch: draft.watch,
                watchedAttributes: draft.watchedAttributes,
              })
            }
          />
        );
      },
    },
  ];

  if (reviewers) {
    columns.push({
      id: "reviewers",
      header: "Reviewers",
      width: 340,
      render: (t) => {
        if (!draft.detect[t.id])
          return (
            <span className="text-caption text-text-secondary">
              Accepted automatically
            </span>
          );
        const ids = toIds(reviewers.value[t.id]);
        const items = ids.map((id) => ({ id, name: reviewerName(id) }));
        const inherited = reviewers.fallback
          ? toIds(reviewers.fallback[t.id]).map(reviewerName).join(", ")
          : "";
        return (
          <span className="flex min-w-0 items-center gap-3">
            <span className="shrink-0">
              <ChipPicker
                compact
                items={items}
                addLabel="Select Reviewers"
                editLabel={`${t.changeLabel} reviewed by ${items.map((i) => i.name).join(", ")}. Edit.`}
                onClick={() =>
                  openEdit({ mode: "one", types: [t.id], selectedIds: ids })
                }
              />
            </span>
            {items.length === 0 && inherited ? (
              <span
                className="min-w-0 truncate text-caption text-text-secondary"
                title={`Default Policy: ${inherited}`}
              >
                Default Policy: {inherited}
              </span>
            ) : null}
          </span>
        );
      },
    });
  }

  // Only one application has connections to report on; a policy's rules hold whatever they are.
  if (eventState) {
    columns.splice(1, 0, {
      id: "sync",
      header: "Event Type",
      width: 240,
      render: (t) => {
        const kind = OOB_SUBJECT_EVENT[t.subject];
        const state = eventState(kind);
        const fetch = EVENT_KINDS.find((k) => k.value === kind)?.label ?? "";
        return (
          // The fetch that finds this change, then whether that connection is on.
          <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 truncate">{fetch}</span>
            <span className="inline-flex shrink-0">
              {state === "on" ? (
                <StatusChip intent="success" label="Enabled" />
              ) : state === "off" ? (
                <StatusChip intent="warning" label="Disabled" />
              ) : (
                <StatusChip intent="neutral" label="Not Configured" />
              )}
            </span>
          </span>
        );
      },
    });
  }

  return (
    <>
      <DataTable<Row>
        layout="fixed"
        fillHeight={fillHeight}
        columns={columns}
        rows={OOB_CHANGE_TYPES}
        selectable
        selectedIds={selected}
        onSelectionChange={setSelected}
        selectionToolbar={
          <>
            <Button
              variant="tertiary"
              size="sm"
              startIcon={<RuleOutlined sx={{ fontSize: 18 }} />}
              onClick={() => (
                setReview(typesOf(selected), true),
                setSelected([])
              )}
            >
              Require Review
            </Button>
            <Button
              variant="tertiary"
              size="sm"
              startIcon={<DoneAllOutlined sx={{ fontSize: 18 }} />}
              onClick={() => (
                setReview(typesOf(selected), false),
                setSelected([])
              )}
            >
              Auto-Approve
            </Button>
            {reviewers ? (
              <>
                <Button
                  variant="tertiary"
                  size="sm"
                  startIcon={<GroupAddOutlined sx={{ fontSize: 18 }} />}
                  onClick={() =>
                    openEdit({
                      mode: "add",
                      types: typesOf(selected),
                      selectedIds: [],
                    })
                  }
                >
                  Add Reviewers
                </Button>
                <Button
                  variant="tertiary"
                  size="sm"
                  startIcon={<SwapHorizOutlined sx={{ fontSize: 18 }} />}
                  onClick={() =>
                    openEdit({
                      mode: "replace",
                      types: typesOf(selected),
                      selectedIds: [],
                    })
                  }
                >
                  Replace Reviewers
                </Button>
                {reviewers.isDefault ? null : (
                  <Button
                    variant="tertiary"
                    size="sm"
                    startIcon={<RestartAltOutlined sx={{ fontSize: 18 }} />}
                    disabled={
                      !typesOf(selected).some(
                        (t) => toIds(reviewers.value[t]).length,
                      )
                    }
                    onClick={() => {
                      reviewers.onChange({
                        ...reviewers.value,
                        ...Object.fromEntries(
                          typesOf(selected).map((t) => [t, fromIds([])]),
                        ),
                      });
                      setSelected([]);
                    }}
                  >
                    Use Default Policy
                  </Button>
                )}
              </>
            ) : null}
          </>
        }
      />

      {reviewers ? (
        <TableSelectDrawer
          open={reviewerEdit !== null}
          onClose={() => setReviewerEdit(null)}
          title={EDIT_COPY[lastEdit.mode].title}
          subtitle={editSubtitle}
          icon={
            <AssignmentIndOutlined
              sx={{ fontSize: 22, color: "var(--ds-color-brand-primary)" }}
            />
          }
          nameHeader="Reviewer"
          entity="reviewer"
          confirmLabel={EDIT_COPY[lastEdit.mode].verb}
          rows={[
            ...roleOptions.map((r) => ({
              id: ROLE(r.id),
              name: r.label,
              description: ROLE_DESCRIPTION[r.id],
              data: { type: "Responsible Person" },
            })),
            ...teams.map((t) => ({
              id: t.id,
              name: t.name,
              description: t.description,
              data: { type: "Governance Team" },
            })),
            ...users
              // Someone chosen earlier stays listed, so they can still be taken off.
              .filter(
                (u) =>
                  u.status === "active" || lastEdit.selectedIds.includes(u.id),
              )
              .map((u) => ({
                id: u.id,
                name: u.name,
                description: u.email,
                data: { type: "User Identity" },
              })),
          ]}
          extraColumns={[{ id: "type", header: "Type", width: 160 }]}
          selectedIds={lastEdit.selectedIds}
          // The Default Policy needs someone for every kind it reviews.
          allowEmpty={
            lastEdit.mode === "one" &&
            !reviewers.isDefault &&
            lastEdit.selectedIds.length > 0
          }
          emptyConfirmLabel="Use Default Policy"
          onApply={applyReviewers}
          showRisk={false}
        />
      ) : null}

      <Modal
        open={attributeEdit !== null}
        onClose={() => setAttributeEdit(null)}
        width={520}
        icon={<TuneOutlined />}
        title="Choose Attributes to Watch"
        subtitle="Pick the account attributes whose changes are held for review. Changes to other attributes are approved automatically."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAttributeEdit(null)}>
              Cancel
            </Button>
            <Button
              disabled={
                attributeEdit?.watch === "selected" &&
                attributeEdit.watchedAttributes.length === 0
              }
              onClick={() => {
                if (attributeEdit) onChange({ ...draft, ...attributeEdit });
                setAttributeEdit(null);
              }}
            >
              Apply
            </Button>
          </div>
        }
      >
        {attributeEdit ? (
          <Section title="Watch">
            <div
              role="radiogroup"
              aria-label="Attributes to watch"
              className="flex items-center gap-6"
            >
              <Radio
                checked={attributeEdit.watch === "all"}
                onChange={() =>
                  setAttributeEdit({ ...attributeEdit, watch: "all" })
                }
                label={`All Attributes (${attributes.length})`}
              />
              <Radio
                checked={attributeEdit.watch === "selected"}
                onChange={() =>
                  setAttributeEdit({ ...attributeEdit, watch: "selected" })
                }
                label="Custom"
              />
            </div>
            {attributeEdit.watch === "selected" ? (
              <div className="mt-3">
                <MultiSelect
                  ariaLabel="Attributes to watch"
                  options={[
                    ...attributes.filter((a) => a.group === "standard"),
                    ...attributes.filter((a) => a.group === "custom"),
                  ].map((a) => ({
                    value: a.id,
                    label: a.label,
                    group: attributes.some((x) => x.group === "custom")
                      ? a.group === "custom"
                        ? "Custom Attributes"
                        : "Predefined Attributes"
                      : undefined,
                  }))}
                  value={attributeEdit.watchedAttributes}
                  onChange={(v) =>
                    setAttributeEdit({ ...attributeEdit, watchedAttributes: v })
                  }
                  emptyLabel="Select attributes"
                  maxChips={3}
                  selectAll
                  searchable
                  searchPlaceholder="Search attributes"
                />
                {attributeEdit.watchedAttributes.length === 0 ? (
                  <p role="alert" className="mt-1 text-caption text-danger">
                    Choose at least one attribute, or watch all of them.
                  </p>
                ) : null}
              </div>
            ) : null}
          </Section>
        ) : null}
      </Modal>
    </>
  );
}
