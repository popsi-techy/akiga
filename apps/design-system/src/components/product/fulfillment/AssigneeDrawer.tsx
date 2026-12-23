'use client';

import * as React from 'react';
import AssignmentIndOutlined from '@mui/icons-material/AssignmentIndOutlined';
import { Avatar, Button, Drawer, InfoBanner, MultiSelect, SettingsRow, SettingsStack, Tooltip } from '@ds/components';
import { assigneeOptions, type AssigneeId } from '@/data/fulfillment-policies';

/**
 * Who a change or task goes to: a check box for each responsible person, and one each for
 * Governance Teams and User Identities that opens a dropdown once ticked. Held until Apply.
 */
export function AssigneeDrawer({
  open,
  onClose,
  title,
  subtitle,
  value,
  entitlementOwner,
  confirmLabel = 'Save',
  onApply,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  value: AssigneeId[];
  /** Offer Entitlement Owner: only when every change or task in question can have one. */
  entitlementOwner: boolean;
  confirmLabel?: string;
  onApply: (ids: AssigneeId[]) => void;
}) {
  const options = React.useMemo(() => assigneeOptions(entitlementOwner), [entitlementOwner]);
  const roles = options.filter((o) => o.group === 'Responsible Person');
  const teams = options.filter((o) => o.group === 'Governance Team');
  const users = options.filter((o) => o.group === 'User Identity');

  const [picked, setPicked] = React.useState<AssigneeId[]>([]);
  const [teamsOn, setTeamsOn] = React.useState(false);
  const [usersOn, setUsersOn] = React.useState(false);
  React.useEffect(() => {
    if (!open) return;
    const known = value.filter((id) => options.some((o) => o.value === id));
    setPicked(known);
    setTeamsOn(known.some((id) => teams.some((t) => t.value === id)));
    setUsersOn(known.some((id) => users.some((u) => u.value === id)));
    // Reset only when the modal opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const pickedRoles = picked.filter((id) => roles.some((r) => r.value === id));
  const pickedTeams = picked.filter((id) => teams.some((t) => t.value === id));
  const pickedUsers = picked.filter((id) => users.some((u) => u.value === id));
  const toggleRole = (id: AssigneeId) => (on: boolean) =>
    setPicked((p) => (on ? [...p, id] : p.filter((x) => x !== id)));
  const result = [...pickedRoles, ...(teamsOn ? pickedTeams : []), ...(usersOn ? pickedUsers : [])];

  // A ticked group with nothing chosen in its dropdown is not finished yet.
  const unfinished = (teamsOn && pickedTeams.length === 0) || (usersOn && pickedUsers.length === 0);
  const empty = result.length === 0;
  const disabled = unfinished || empty;
  const reason = empty
    ? 'Select at least one assignee.'
    : teamsOn && pickedTeams.length === 0
      ? 'Select at least one governance team, or clear Governance Teams.'
      : usersOn && pickedUsers.length === 0
        ? 'Select at least one user identity, or clear Specific User Identities.'
        : '';

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<AssignmentIndOutlined sx={{ fontSize: 22 }} />}
      title={title}
      subtitle={subtitle}
      width={760}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Tooltip title={reason}>
            <Button variant="primary" disabled={disabled} onClick={() => onApply(result)}>
              {confirmLabel}
            </Button>
          </Tooltip>
        </>
      }
    >
      <SettingsStack>
        {roles.map((r) => (
          <SettingsRow
            key={r.value}
            surface="subtle"
            title={r.label}
            selection={{ checked: pickedRoles.includes(r.value), onChange: toggleRole(r.value), ariaLabel: r.label }}
          />
        ))}
        <SettingsRow
          surface="subtle"
          title="Governance Teams"
          selection={{ checked: teamsOn, onChange: setTeamsOn, ariaLabel: 'Governance Teams' }}
        >
              <div className="w-[300px]">
                <MultiSelect
                  ariaLabel="Governance teams"
                  options={teams.map((t) => ({
                    value: t.value,
                    label: t.label,
                    icon: <Avatar name={t.label} size="xs" kind="entity" />,
                  }))}
                  value={pickedTeams}
                  onChange={(ids) => {
                    setPicked([...pickedRoles, ...ids, ...pickedUsers]);
                    setTeamsOn(ids.length > 0);
                  }}
                  placeholder="Select teams"
                  searchable
                  searchPlaceholder="Search teams"
                  maxChips={3}
                />
              </div>
        </SettingsRow>
        <SettingsRow
          surface="subtle"
          title="Specific User Identities"
          selection={{ checked: usersOn, onChange: setUsersOn, ariaLabel: 'Specific User Identities' }}
        >
              <div className="w-[300px]">
                <MultiSelect
                  ariaLabel="User identities"
                  options={users.map((u) => ({
                    value: u.value,
                    label: u.label,
                    description: u.description,
                    icon: <Avatar name={u.label} size="xs" />,
                  }))}
                  value={pickedUsers}
                  onChange={(ids) => {
                    setPicked([...pickedRoles, ...pickedTeams, ...ids]);
                    setUsersOn(ids.length > 0);
                  }}
                  placeholder="Select user identities"
                  searchable
                  searchPlaceholder="Search user identities"
                  pageSize={50}
                  maxChips={3}
                />
              </div>
        </SettingsRow>
      </SettingsStack>
      <InfoBanner description="With more than one assignee, or a team, everyone chosen sees the work. The first to claim it takes it on, and the others see who has it." />
    </Drawer>
  );
}
