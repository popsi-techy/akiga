'use client';

/**
 * Out-of-band detection set up on a fetch event, from Manage Connections (prototype: OutOfBandTest).
 *
 * The fetch that reads a subject is the sync that finds its changes, so its setup sits on that
 * event: Accounts Fetch governs account changes, Entitlements Fetch entitlement changes. One drawer
 * per subject, the same one the Out-of-Band Changes list opens, so a governance reviewer never has
 * to go through the connector screens.
 *
 *   1. Detect Out-of-Band Changes       the subject's switch
 *   2. Changes to Govern                one card per change type, switched on or off. An on card
 *                                       opens a sub card: attribute changes pick All or Custom
 *                                       attributes (a dropdown), and every type picks its reviewers
 *                                       from a dropdown, as approvers are picked on the policy canvas
 *   3. Baseline                         when the first sync set it, or that the next one will
 */
import * as React from 'react';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import {
  Button,
  ChipPicker,
  Drawer,
  EntityTitle,
  InfoBanner,
  MultiSelect,
  Radio,
  SettingsNested,
  SettingsRow,
  Switch,
  useToast,
} from '@ds/components';
import { TableSelectDrawer } from '@/components/product/automation/TableSelectDrawer';
import { listGovernanceTeamRows, listUserIdentities } from '@/data/directory';
import { eventKindMeta } from '@/data/connection-events';
import {
  OOB_CHANGE_TYPES,
  OOB_RECIPIENTS,
  OOB_SUBJECT_EVENT,
  getOobSettings,
  mappedWatchableAttributes,
  recipientUnavailable,
  saveOobSubjectSettings,
  type OobChangeType,
  type OobNotifyRule,
  type OobSubject,
} from '@/data/out-of-band';
import { formatDateTime } from '@/lib/datetime';

interface Draft {
  on: boolean;
  detect: Partial<Record<OobChangeType, boolean>>;
  watch: 'all' | 'selected';
  watchedAttributes: string[];
  reviewers: Partial<Record<OobChangeType, OobNotifyRule>>;
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

function draftOf(applicationId: string, subject: OobSubject): Draft {
  const s = getOobSettings(applicationId);
  const types = OOB_CHANGE_TYPES.filter((t) => t.subject === subject).map((t) => t.id);
  return {
    on: s.detection.subjects?.[subject] ?? s.detection.enabled,
    detect: Object.fromEntries(types.map((t) => [t, s.detection.detect[t]])),
    watch: s.detection.watch,
    watchedAttributes: s.detection.watchedAttributes,
    reviewers: Object.fromEntries(types.map((t) => [t, s.notifications[t]])),
  };
}

/** One line for the Manage Connections row: what is governed and by how many reviewer kinds. */
export function oobEventSummary(applicationId: string, subject: OobSubject): { on: boolean; text: string } {
  const d = draftOf(applicationId, subject);
  if (!d.on) return { on: false, text: 'Changes this fetch finds are synced without review.' };
  const types = OOB_CHANGE_TYPES.filter((t) => t.subject === subject && d.detect[t.id]);
  return { on: true, text: types.length ? `Governs ${types.map((t) => t.label.toLowerCase()).join(', ')}.` : 'On, with no change chosen.' };
}

export function OutOfBandEventDrawer({
  open,
  applicationId,
  applicationName,
  subject,
  onClose,
  onSaved,
}: {
  open: boolean;
  applicationId: string;
  applicationName: string;
  subject: OobSubject;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const [draft, setDraft] = React.useState<Draft>(() => draftOf(applicationId, subject));
  const [saved, setSaved] = React.useState<Draft>(draft);
  const [picking, setPicking] = React.useState<{ type: OobChangeType; kind: 'teams' | 'users' } | null>(null);
  const [baselineAt, setBaselineAt] = React.useState<string | undefined>();
  // A team or user reviewer picked in the dropdown before any is chosen in its drawer.
  const [pendingKinds, setPendingKinds] = React.useState<Partial<Record<OobChangeType, ('teams' | 'users')[]>>>({});

  React.useEffect(() => {
    if (!open) return;
    const d = draftOf(applicationId, subject);
    setDraft(d);
    setSaved(d);
    setBaselineAt(getOobSettings(applicationId).detection.baselineAt?.[subject]);
    setPendingKinds({});
  }, [open, applicationId, subject]);

  const eventLabel = eventKindMeta(OOB_SUBJECT_EVENT[subject]).label;
  const types = OOB_CHANGE_TYPES.filter((t) => t.subject === subject);
  const chosen = types.filter((t) => draft.detect[t.id]);
  const attributes = React.useMemo(() => (open ? mappedWatchableAttributes(applicationId) : []), [open, applicationId]);
  const teams = React.useMemo(() => (picking?.kind === 'teams' ? listGovernanceTeamRows() : []), [picking]);
  const people = React.useMemo(() => (picking?.kind === 'users' ? listUserIdentities().filter((u) => u.status === 'active') : []), [picking]);
  const teamName = React.useMemo(() => new Map(listGovernanceTeamRows().map((t) => [t.id, t.name])), []);
  const userName = React.useMemo(() => new Map(listUserIdentities().map((u) => [u.id, u.name])), []);

  const noneChosen = draft.on && chosen.length === 0;
  const noAttributes = draft.on && subject === 'account' && draft.detect['attribute-changed'] && draft.watch === 'selected' && draft.watchedAttributes.length === 0;
  const dirty = !same(draft, saved);

  const setDetect = (t: OobChangeType, on: boolean) => setDraft({ ...draft, detect: { ...draft.detect, [t]: on } });
  const setRule = (t: OobChangeType, patch: Partial<OobNotifyRule>) =>
    setDraft({ ...draft, reviewers: { ...draft.reviewers, [t]: { ...draft.reviewers[t]!, ...patch } } });
  const toggleAttribute = (id: string, on: boolean) =>
    setDraft({ ...draft, watchedAttributes: on ? [...draft.watchedAttributes, id] : draft.watchedAttributes.filter((a) => a !== id) });

  const save = () => {
    saveOobSubjectSettings(applicationId, subject, draft);
    toast.success(draft.on ? 'Out-of-band detection saved.' : 'Out-of-band detection turned off.');
    onSaved?.();
    onClose();
  };

  const section = (title: string, description: string, body: React.ReactNode) => (
    <section>
      <h3 className="text-body-sm-strong text-text-primary">{title}</h3>
      <p className="mb-2 mt-0.5 text-caption text-text-secondary">{description}</p>
      {body}
    </section>
  );

  const label = (text: string) => <p className="mb-1.5 text-body-sm-medium text-text-primary">{text}</p>;

  const attributeChoice = (
    <div>
      {label('Attributes to Watch')}
      <div role="radiogroup" aria-label="Attributes to watch" className="flex flex-wrap items-center gap-x-6 gap-y-2">
        <Radio checked={draft.watch === 'all'} onChange={() => setDraft({ ...draft, watch: 'all' })} label={`All Attributes (${attributes.length})`} />
        <Radio checked={draft.watch === 'selected'} onChange={() => setDraft({ ...draft, watch: 'selected' })} label="Custom" />
      </div>
      {draft.watch === 'selected' ? (
        <div className="mt-2.5">
          <MultiSelect
            ariaLabel="Attributes to watch"
            options={attributes.map((a) => ({ value: a.id, label: a.label }))}
            value={draft.watchedAttributes}
            onChange={(v) => setDraft({ ...draft, watchedAttributes: v })}
            emptyLabel="Select attributes"
            maxChips={4}
            selectAll
            helperText={noAttributes ? undefined : `Only attributes ${eventLabel} maps can be compared.`}
          />
          {noAttributes ? <p className="mt-1.5 text-caption text-danger">Choose at least one attribute, or watch all of them.</p> : null}
        </div>
      ) : null}
    </div>
  );

  const reviewerChoice = (t: (typeof OOB_CHANGE_TYPES)[number]) => {
    const rule = draft.reviewers[t.id]!;
    const pending = pendingKinds[t.id] ?? [];
    const hasTeams = rule.teamIds.length > 0 || pending.includes('teams');
    const hasUsers = rule.userIds.length > 0 || pending.includes('users');
    const options = [
      ...OOB_RECIPIENTS.filter((r) => !recipientUnavailable(t.id, r.id)).map((r) => ({ value: r.id, label: r.label })),
      { value: 'teams', label: 'Governance Team' },
      { value: 'users', label: 'User' },
    ];
    const value = [
      ...OOB_RECIPIENTS.filter((r) => !recipientUnavailable(t.id, r.id) && rule[r.id]).map((r) => r.id as string),
      ...(hasTeams ? ['teams'] : []),
      ...(hasUsers ? ['users'] : []),
    ];
    const change = (next: string[]) => {
      const patch: Partial<OobNotifyRule> = {};
      for (const r of OOB_RECIPIENTS) if (!recipientUnavailable(t.id, r.id)) patch[r.id] = next.includes(r.id);
      if (!next.includes('teams')) patch.teamIds = [];
      if (!next.includes('users')) patch.userIds = [];
      setRule(t.id, patch);
      setPendingKinds({ ...pendingKinds, [t.id]: (['teams', 'users'] as const).filter((k) => next.includes(k)) });
    };
    const teamItems = rule.teamIds.map((id) => ({ id, name: teamName.get(id) ?? id }));
    const userItems = rule.userIds.map((id) => ({ id, name: userName.get(id) ?? id }));
    return (
      <div>
        {label('Reviewers')}
        <MultiSelect
          ariaLabel={`Reviewers of ${t.label.toLowerCase()}`}
          options={options}
          value={value}
          onChange={change}
          emptyLabel="Administrators only"
          maxChips={3}
          helperText="Reviewers accept or revert a change alongside administrators, and are notified when a sync finds one."
        />
        {hasTeams || hasUsers ? (
          <div className="mt-2.5 flex flex-wrap items-center gap-2">
            {hasTeams ? (
              <ChipPicker
                compact
                items={teamItems}
                addLabel="Select Governance Teams"
                editLabel={`Reviewing governance teams: ${teamItems.map((i) => i.name).join(', ')}. Edit.`}
                onClick={() => setPicking({ type: t.id, kind: 'teams' })}
              />
            ) : null}
            {hasUsers ? (
              <ChipPicker
                compact
                items={userItems}
                addLabel="Select Users"
                editLabel={`Reviewing users: ${userItems.map((i) => i.name).join(', ')}. Edit.`}
                onClick={() => setPicking({ type: t.id, kind: 'users' })}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    );
  };

  const changeCard = (t: (typeof OOB_CHANGE_TYPES)[number]) => {
    const on = Boolean(draft.detect[t.id]);
    return (
      <SettingsRow
        key={t.id}
        surface="subtle"
        title={t.label}
        description={t.description}
        nested={
          on ? (
            <SettingsNested>
              <div className="flex flex-col gap-4 py-3">
                {t.id === 'attribute-changed' ? attributeChoice : null}
                {reviewerChoice(t)}
              </div>
            </SettingsNested>
          ) : null
        }
      >
        <Switch checked={on} onChange={(_, v) => setDetect(t.id, v)} inputProps={{ 'aria-label': `Govern ${t.label.toLowerCase()}` }} />
      </SettingsRow>
    );
  };

  const pickingLabel = picking ? OOB_CHANGE_TYPES.find((t) => t.id === picking.type)!.label.toLowerCase() : '';

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        width={640}
        icon={<DifferenceOutlined />}
        title={<EntityTitle parts={['Out-of-Band Detection on', { name: eventLabel }]} />}
        subtitle={`Changes made to ${subject === 'account' ? 'accounts' : 'entitlements and their assignments'} directly in ${applicationName}, found when ${eventLabel} runs.`}
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={save} disabled={!dirty || noneChosen || noAttributes}>
              Save
            </Button>
          </div>
        }
      >
        <div className="flex flex-col gap-6">
          <SettingsRow
            surface="subtle"
            title="Detect Out-of-Band Changes"
            description={`After each ${eventLabel} sync, compare ${applicationName} with what IGA provisioned and hold every difference for review.`}
          >
            <Switch
              checked={draft.on}
              onChange={(_, on) => setDraft({ ...draft, on })}
              inputProps={{ 'aria-label': `Detect out-of-band changes on ${eventLabel}` }}
            />
          </SettingsRow>

          {draft.on ? (
            <>
              {section(
                'Changes to Govern',
                'Each change of these kinds waits in Out-of-Band Changes until a reviewer or an administrator accepts or reverts it.',
                <div className="flex flex-col gap-3">{types.map(changeCard)}</div>,
              )}
              {noneChosen ? <p className="-mt-4 text-caption text-danger">Turn on at least one change, or turn detection off.</p> : null}

              <InfoBanner
                tone="info"
                title={baselineAt ? 'Baseline Set' : 'Baseline Pending'}
                description={
                  baselineAt
                    ? `The ${eventLabel} sync of ${formatDateTime(baselineAt)} set the baseline. Only differences found after it are held for review.`
                    : `The next ${eventLabel} sync sets the baseline. Nothing is flagged until then, so existing access is never mistaken for a change.`
                }
              />
            </>
          ) : (
            <InfoBanner
              tone="info"
              title="Detection Is Off"
              description={`${eventLabel} still brings changes into IGA, but nothing is held for review. Your choices are kept for when you turn it back on.`}
            />
          )}
        </div>
      </Drawer>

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
        selectedIds={picking ? draft.reviewers[picking.type]!.teamIds : []}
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
        selectedIds={picking ? draft.reviewers[picking.type]!.userIds : []}
        allowEmpty
        emptyConfirmLabel="Remove Users"
        onApply={(ids) => {
          if (picking) setRule(picking.type, { userIds: ids });
          setPicking(null);
        }}
        showRisk={false}
      />
    </>
  );
}
