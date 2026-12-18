"use client";

import * as React from "react";
import GroupsOutlined from "@mui/icons-material/GroupsOutlined";
import PersonAddAltOutlined from "@mui/icons-material/PersonAddAltOutlined";
import {
  ChipPicker,
  SettingsRow,
  SettingsStack,
  Switch,
  TableSelectDrawer,
} from "@ds/components";
import { listGovernanceTeamRows, listUserIdentities } from "@/data/directory";
import {
  OOB_RECIPIENTS,
  type OobNotifyRule,
  type OobRecipient,
} from "@/data/out-of-band";

/** A role that cannot review a change leaves it to the other reviewers, so each row says what it covers. */
const ROLE_NOTE: Record<OobRecipient, string> = {
  applicationOwner: "Reviews every kind of change.",
  entitlementOwner: "Reviews only entitlements granted or revoked.",
  userManager: "Does not review new accounts or new entitlements.",
};

export const reviewerCount = (r: OobNotifyRule) =>
  OOB_RECIPIENTS.filter((x) => r[x.id]).length +
  r.teamIds.length +
  r.userIds.length;

/**
 * Who reviews changes made outside IGA: one set for every kind of change. Shared by one
 * application's review setup and an Out-of-Band Detection Policy. Controlled.
 */
export function ReviewerFields({
  value,
  onChange,
}: {
  value: OobNotifyRule;
  onChange: (reviewers: OobNotifyRule) => void;
}) {
  const [picking, setPicking] = React.useState<"teams" | "users" | null>(null);
  const teams = React.useMemo(() => listGovernanceTeamRows(), []);
  const users = React.useMemo(() => listUserIdentities(), []);
  const named = (ids: string[], from: { id: string; name: string }[]) =>
    ids.map((id) => ({ id, name: from.find((x) => x.id === id)?.name ?? id }));
  const chosenTeams = named(value.teamIds, teams);
  const chosenUsers = named(value.userIds, users);

  return (
    <>
      <SettingsStack>
        {OOB_RECIPIENTS.map((r) => (
          <SettingsRow
            key={r.id}
            surface="subtle"
            title={r.label}
            description={ROLE_NOTE[r.id]}
          >
            <Switch
              checked={value[r.id]}
              onChange={(_, on) => onChange({ ...value, [r.id]: on })}
              inputProps={{ "aria-label": `${r.label} reviews changes` }}
            />
          </SettingsRow>
        ))}
        <SettingsRow
          surface="subtle"
          title="Governance Teams"
          description="Reviewers in these teams review every kind of change."
        >
          <ChipPicker
            items={chosenTeams}
            addLabel="Select Teams"
            editLabel={`Governance teams: ${chosenTeams.map((t) => t.name).join(", ")}. Edit.`}
            onClick={() => setPicking("teams")}
          />
        </SettingsRow>
        <SettingsRow
          surface="subtle"
          title="Specific User Identities"
          description="These people review every kind of change."
        >
          <ChipPicker
            items={chosenUsers}
            addLabel="Select Identities"
            editLabel={`User identities: ${chosenUsers.map((u) => u.name).join(", ")}. Edit.`}
            onClick={() => setPicking("users")}
          />
        </SettingsRow>
      </SettingsStack>

      <TableSelectDrawer
        open={picking === "teams"}
        onClose={() => setPicking(null)}
        title="Select Governance Teams"
        subtitle="Reviewers in these teams review every kind of change."
        icon={
          <GroupsOutlined
            sx={{ fontSize: 22, color: "var(--ds-color-brand-primary)" }}
          />
        }
        nameHeader="Governance Team"
        entity="governance team"
        confirmLabel="Apply"
        rows={teams.map((t) => ({
          id: t.id,
          name: t.name,
          description: t.description,
          data: { reviewers: t.reviewerCount },
        }))}
        extraColumns={[
          { id: "reviewers", header: "Reviewers", width: 136, align: "right" },
        ]}
        selectedIds={value.teamIds}
        allowEmpty={value.teamIds.length > 0}
        emptyConfirmLabel="Remove Teams"
        onApply={(teamIds) => {
          onChange({ ...value, teamIds });
          setPicking(null);
        }}
        showRisk={false}
      />

      <TableSelectDrawer
        open={picking === "users"}
        onClose={() => setPicking(null)}
        title="Select User Identities"
        subtitle="These people review every kind of change."
        icon={
          <PersonAddAltOutlined
            sx={{ fontSize: 22, color: "var(--ds-color-brand-primary)" }}
          />
        }
        nameHeader="User Identity"
        descriptionPlacement="below-name"
        avatarKind="person"
        entity="user identity"
        entityPlural="user identities"
        confirmLabel="Apply"
        rows={users
          // Someone chosen earlier stays listed, so they can still be taken off.
          .filter((u) => u.status === "active" || value.userIds.includes(u.id))
          .map((u) => ({
            id: u.id,
            name: u.name,
            description: u.email,
            data: { department: u.department || "—" },
          }))}
        extraColumns={[{ id: "department", header: "Department", width: 160 }]}
        selectedIds={value.userIds}
        allowEmpty={value.userIds.length > 0}
        emptyConfirmLabel="Remove Identities"
        onApply={(userIds) => {
          onChange({ ...value, userIds });
          setPicking(null);
        }}
        showRisk={false}
      />
    </>
  );
}
