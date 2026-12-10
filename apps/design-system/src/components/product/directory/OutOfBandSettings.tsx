'use client';

import * as React from 'react';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import HowToRegOutlined from '@mui/icons-material/HowToRegOutlined';
import {
  Button,
  Checkbox,
  ChipPicker,
  DataTable,
  EmptyState,
  Radio,
  SettingsInfoBanner,
  SettingsNested,
  SettingsSubOption,
  SettingsNestedRow,
  SettingsRow,
  SettingsSection,
  SettingsStack,
  Switch,
  Tooltip,
  useToast,
  type Column,
} from '@ds/components';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { listGovernanceTeamRows, listUserIdentities } from '@/data/directory';
import {
  OOB_CHANGE_TYPES,
  OOB_RECIPIENTS,
  getOobSettings,
  recipientUnavailable,
  saveOobDetection,
  saveOobNotifications,
  supportsOutOfBand,
  watchableAttributes,
  type OobChangeType,
  type OobDetectionSettings,
  type OobNotifyRule,
  type OobSubject,
} from '@/data/out-of-band';

type Notifications = Record<OobChangeType, OobNotifyRule>;
type Picking = { type: OobChangeType; kind: 'teams' | 'users' } | null;

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/**
 * Configure › Out-of-Band Detection — what a sync should treat as a change made outside IGA, and
 * who hears about it. Two sections on one page, each saved on its own: what is detected rarely
 * changes with who is told.
 *
 * An authoritative identity source has nothing to compare against: changes made there are where
 * identities come from. It gets an empty state pointing at the switch in Basic Details.
 */
export function OutOfBandSettings({
  applicationId,
  applicationName,
  onOpenBasicDetails,
}: {
  applicationId: string;
  applicationName: string;
  onOpenBasicDetails?: () => void;
}) {
  const toast = useToast();
  const [supported, setSupported] = React.useState<boolean | null>(null);
  const [detection, setDetection] = React.useState<OobDetectionSettings | null>(null);
  const [savedDetection, setSavedDetection] = React.useState<OobDetectionSettings | null>(null);
  const [notify, setNotify] = React.useState<Notifications | null>(null);
  const [savedNotify, setSavedNotify] = React.useState<Notifications | null>(null);
  const [attributesOpen, setAttributesOpen] = React.useState(false);
  const [picking, setPicking] = React.useState<Picking>(null);

  React.useEffect(() => {
    setSupported(supportsOutOfBand(applicationId));
    const s = getOobSettings(applicationId);
    setDetection(s.detection);
    setSavedDetection(s.detection);
    setNotify(s.notifications);
    setSavedNotify(s.notifications);
  }, [applicationId]);

  const attributes = React.useMemo(() => watchableAttributes(), []);
  const teams = React.useMemo(() => (picking?.kind === 'teams' ? listGovernanceTeamRows() : []), [picking]);
  const people = React.useMemo(
    () => (picking?.kind === 'users' ? listUserIdentities().filter((u) => u.status === 'active') : []),
    [picking],
  );
  const teamName = React.useMemo(() => new Map(listGovernanceTeamRows().map((t) => [t.id, t.name])), []);
  const userName = React.useMemo(() => new Map(listUserIdentities().map((u) => [u.id, u.name])), []);

  if (supported === null || !detection || !savedDetection || !notify || !savedNotify) {
    return <p className="text-body-sm text-text-secondary">Loading settings…</p>;
  }

  if (!supported) {
    return (
      <div className="grid min-h-[360px] flex-1 place-items-center">
        <EmptyState
          size="md"
          icon={<HowToRegOutlined />}
          title="Not Watched for Out-of-Band Changes"
          description={`${applicationName} is the authoritative identity source: identities start here, so a change made in it is the record, not a departure from it. To watch it, turn off Authoritative Identity Source in Basic Details.`}
          action={
            onOpenBasicDetails ? (
              <Button variant="secondary" onClick={onOpenBasicDetails}>
                Open Basic Details
              </Button>
            ) : undefined
          }
        />
      </div>
    );
  }

  const enabledTypes = OOB_CHANGE_TYPES.filter((t) => detection.detect[t.id]);
  const noneChosen = detection.enabled && enabledTypes.length === 0;
  const noAttributes =
    detection.enabled && detection.detect['attribute-changed'] && detection.watch === 'selected' && detection.watchedAttributes.length === 0;
  const detectionDirty = !same(detection, savedDetection);
  const notifyDirty = !same(notify, savedNotify);

  const setDetect = (t: OobChangeType, on: boolean) => setDetection({ ...detection, detect: { ...detection.detect, [t]: on } });
  const setRule = (t: OobChangeType, patch: Partial<OobNotifyRule>) => setNotify({ ...notify, [t]: { ...notify[t], ...patch } });

  const saveDetection = () => {
    const saved = saveOobDetection(applicationId, detection).detection;
    setDetection(saved);
    setSavedDetection(saved);
    toast.success(detection.enabled ? 'Out-of-band detection saved.' : 'Out-of-band detection turned off.');
  };
  const saveNotify = () => {
    const saved = saveOobNotifications(applicationId, notify).notifications;
    setNotify(saved);
    setSavedNotify(saved);
    toast.success('Reviewer settings saved.');
  };

  const watchedItems = detection.watchedAttributes.flatMap((id) => {
    const a = attributes.find((x) => x.id === id);
    return a ? [{ id: a.id, name: a.label }] : [];
  });

  const switchRow = (t: (typeof OOB_CHANGE_TYPES)[number]) => (
    <SettingsNestedRow
      key={t.id}
      title={t.label}
      description={t.description}
      // Which attributes to watch belongs to attribute changes: attached under it, shown while it is on.
      sub={t.id === 'attribute-changed' && detection.detect[t.id] ? watchedAttributesBlock : undefined}
    >
      <Switch
        checked={detection.detect[t.id]}
        onChange={(_, on) => setDetect(t.id, on)}
        inputProps={{ 'aria-label': `Detect ${t.label.toLowerCase()}` }}
      />
    </SettingsNestedRow>
  );

  const watchedAttributesBlock = (
    <SettingsSubOption title="Attributes to Watch" description="A change to any other attribute is synced as usual and not held for review.">
      <div role="radiogroup" aria-label="Attributes to watch" className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <Radio
          checked={detection.watch === 'all'}
          onChange={() => setDetection({ ...detection, watch: 'all' })}
          label="All mapped attributes"
        />
        <Radio
          checked={detection.watch === 'selected'}
          onChange={() => setDetection({ ...detection, watch: 'selected' })}
          label="Only selected attributes"
        />
        {detection.watch === 'selected' ? (
          <ChipPicker
            items={watchedItems}
            max={2}
            addLabel="Add Attributes"
            editLabel={`Watched attributes: ${watchedItems.map((i) => i.name).join(', ')}. Edit.`}
            onClick={() => setAttributesOpen(true)}
          />
        ) : null}
      </div>
      {noAttributes ? <p className="mt-2 text-caption text-danger">Choose at least one attribute, or watch all of them.</p> : null}
    </SettingsSubOption>
  );

  const group = (subject: OobSubject, title: string, description: string) => (
    <SettingsRow
      surface="subtle"
      title={title}
      description={description}
      nested={
        <SettingsNested>
          {OOB_CHANGE_TYPES.filter((t) => t.subject === subject).map(switchRow)}
        </SettingsNested>
      }
    />
  );

  const recipientCell = (row: { id: OobChangeType }, r: (typeof OOB_RECIPIENTS)[number]) => {
    const why = recipientUnavailable(row.id, r.id);
    const box = (
      <Checkbox
        checked={!why && notify[row.id][r.id]}
        disabled={Boolean(why)}
        onChange={(on) => setRule(row.id, { [r.id]: on })}
        ariaLabel={`${r.label} reviews ${row.id.replace('-', ' ')}`}
      />
    );
    return (
      <div className="flex justify-center">
        {why ? (
          <Tooltip title={why}>
            <span tabIndex={0} aria-label={why} className="inline-flex">
              {box}
            </span>
          </Tooltip>
        ) : (
          box
        )}
      </div>
    );
  };

  const columns: Column<{ id: OobChangeType }>[] = [
    {
      id: 'change',
      header: 'Change',
      width: 180,
      wrap: true,
      render: (row) => <span className="text-body-sm-strong text-text-primary">{OOB_CHANGE_TYPES.find((t) => t.id === row.id)!.label}</span>,
    },
    ...OOB_RECIPIENTS.map((r) => ({
      id: r.id,
      header: r.label,
      // Each header whole: "Application Owner" needs 148 with the cell padding.
      width: r.id === 'userManager' ? 124 : 148,
      align: 'center' as const,
      wrap: true,
      render: (row: { id: OobChangeType }) => recipientCell(row, r),
    })),
    {
      id: 'teams',
      header: 'Governance Teams',
      width: 168,
      wrap: true,
      render: (row) => {
        const items = notify[row.id].teamIds.map((id) => ({ id, name: teamName.get(id) ?? id }));
        return (
          <ChipPicker
            compact
            items={items}
            addLabel="Add Teams"
            editLabel={`Governance teams: ${items.map((i) => i.name).join(', ')}. Edit.`}
            onClick={() => setPicking({ type: row.id, kind: 'teams' })}
          />
        );
      },
    },
    {
      id: 'users',
      header: 'Individual Users',
      width: 168,
      wrap: true,
      render: (row) => {
        const items = notify[row.id].userIds.map((id) => ({ id, name: userName.get(id) ?? id }));
        return (
          <ChipPicker
            compact
            items={items}
            addLabel="Add Users"
            editLabel={`Individual users: ${items.map((i) => i.name).join(', ')}. Edit.`}
            onClick={() => setPicking({ type: row.id, kind: 'users' })}
          />
        );
      },
    },
  ];

  const pickingLabel = picking ? OOB_CHANGE_TYPES.find((t) => t.id === picking.type)!.label.toLowerCase() : '';

  return (
    // Sections are separated by space, not a rule.
    <div className="flex w-full min-w-0 max-w-[1040px] flex-col gap-10">
      <h2 className="sr-only">Out-of-Band Detection</h2>
      <SettingsSection
        title="Detection"
        onReset={() => setDetection(savedDetection)}
        resetDisabled={!detectionDirty}
        onSave={saveDetection}
        saveDisabled={!detectionDirty || noneChosen || noAttributes}
      >
        <SettingsStack>
          <SettingsRow
            surface="subtle"
            title="Detect Out-of-Band Changes"
            description={`After each sync, compare ${applicationName} with what IGA provisioned, and hold every difference for review.`}
          >
            <Switch
              checked={detection.enabled}
              onChange={(_, on) => setDetection({ ...detection, enabled: on })}
              inputProps={{ 'aria-label': 'Detect out-of-band changes' }}
            />
          </SettingsRow>
          {detection.enabled ? group('account', 'Accounts', `Changes made to accounts in ${applicationName}.`) : null}
          {detection.enabled ? group('entitlement', 'Entitlements', `Changes made to entitlements and their assignments in ${applicationName}.`) : null}
        </SettingsStack>
        <div className="mt-4">
          {noneChosen ? (
            <p className="text-caption text-danger">Turn on at least one change, or turn detection off.</p>
          ) : detection.enabled ? (
            <SettingsInfoBanner>
              Detected changes wait in Reconciliation › Out-of-Band Changes. Nothing changes in {applicationName} until an administrator
              or a reviewer accepts or reverts them.
            </SettingsInfoBanner>
          ) : (
            <SettingsInfoBanner>
              Detection is off. Syncs still bring changes into IGA, but nothing is held for review. Your choices are kept for when you
              turn it back on.
            </SettingsInfoBanner>
          )}
        </div>
      </SettingsSection>

      <SettingsSection
        title="Reviewers"
        description="Who reviews and resolves each change alongside administrators, notified when a sync finds one."
        onReset={() => setNotify(savedNotify)}
        resetDisabled={!notifyDirty}
        onSave={saveNotify}
        saveDisabled={!notifyDirty}
      >
        {detection.enabled && enabledTypes.length > 0 ? (
          <>
            <DataTable<{ id: OobChangeType }>
              layout="fixed"
              columns={columns}
              rows={enabledTypes.map((t) => ({ id: t.id }))}
              paginated={false}
              stickyFirstColumn={false}
            />
          </>
        ) : (
          <div className="rounded-md bg-subtle px-4 py-6">
            <EmptyState
              size="sm"
              icon={<TuneOutlined />}
              title="Nothing to Review"
              description="Turn on detection and choose at least one change to decide who reviews it."
            />
          </div>
        )}
      </SettingsSection>

      <TableSelectDrawer
        open={attributesOpen}
        onClose={() => setAttributesOpen(false)}
        title="Attributes to Watch"
        subtitle={`A change to one of these on a ${applicationName} account is held for review.`}
        icon={<TuneOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Attribute"
        descriptionHeader="Name"
        entity="attribute"
        confirmLabel="Save"
        rows={attributes.map((a) => ({ id: a.id, name: a.label, description: a.id }))}
        views={[
          {
            id: 'standard',
            label: 'Standard',
            rows: attributes.filter((a) => a.group === 'standard').map((a) => ({ id: a.id, name: a.label, description: a.id })),
          },
          {
            id: 'custom',
            label: 'Custom',
            rows: attributes.filter((a) => a.group === 'custom').map((a) => ({ id: a.id, name: a.label, description: a.id })),
            emptyTitle: 'No Custom Attributes',
            emptyMessage: 'Custom attributes created in Configurations appear here.',
          },
        ]}
        selectedIds={detection.watchedAttributes}
        allowEmpty
        emptyConfirmLabel="Clear Attributes"
        onApply={(ids) => {
          setDetection({ ...detection, watchedAttributes: ids });
          setAttributesOpen(false);
        }}
        showRisk={false}
      />

      <TableSelectDrawer
        open={picking?.kind === 'teams'}
        onClose={() => setPicking(null)}
        title="Reviewing Governance Teams"
        subtitle={`Every reviewer in the team can accept or revert ${pickingLabel}.`}
        icon={<GroupsOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Governance Team"
        entity="governance team"
        entityPlural="governance teams"
        confirmLabel="Save"
        rows={teams.map((t) => ({ id: t.id, name: t.name, description: t.description, data: { reviewers: t.reviewerCount } }))}
        extraColumns={[{ id: 'reviewers', header: 'Reviewers', width: 110, align: 'right' }]}
        selectedIds={picking ? notify[picking.type].teamIds : []}
        allowEmpty
        emptyConfirmLabel="Remove Teams"
        onApply={(ids) => {
          if (picking) setRule(picking.type, { teamIds: ids });
          setPicking(null);
        }}
        showRisk={false}
      />

      <TableSelectDrawer
        open={picking?.kind === 'users'}
        onClose={() => setPicking(null)}
        title="Reviewing Users"
        subtitle={`These people can accept or revert ${pickingLabel}, whoever owns the application.`}
        icon={<PersonAddAltOutlined sx={{ fontSize: 22, color: 'var(--ds-color-brand-primary)' }} />}
        nameHeader="Name"
        descriptionHeader="Email"
        descriptionPlacement="below-name"
        avatarKind="person"
        entity="user"
        confirmLabel="Save"
        rows={people.map((p) => ({ id: p.id, name: p.name, description: p.email, data: { department: p.department || '—' } }))}
        extraColumns={[{ id: 'department', header: 'Department', width: 160 }]}
        selectedIds={picking ? notify[picking.type].userIds : []}
        allowEmpty
        emptyConfirmLabel="Remove Users"
        onApply={(ids) => {
          if (picking) setRule(picking.type, { userIds: ids });
          setPicking(null);
        }}
        showRisk={false}
      />
    </div>
  );
}
