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
 */
import * as React from 'react';
import DifferenceOutlined from '@mui/icons-material/DifferenceOutlined';
import GroupsOutlined from '@mui/icons-material/GroupsOutlined';
import PersonAddAltOutlined from '@mui/icons-material/PersonAddAltOutlined';
import {
  Button,
  ChipPicker,
  Drawer,
  InfoBanner,
  MultiSelect,
  Radio,
  SettingsNested,
  SettingsNestedRow,
  SettingsStack,
  SettingsSubOption,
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
export function oobEventSummary(
  applicationId: string,
  subject: OobSubject,
): { on: boolean; text: string; types: { id: string; name: string }[] } {
  const d = draftOf(applicationId, subject);
  if (!d.on) return { on: false, text: 'Changes this fetch finds are synced without review.', types: [] };
  const types = OOB_CHANGE_TYPES.filter((t) => t.subject === subject && d.detect[t.id]);
  return {
    on: true,
    text: types.length ? `Governs ${types.map((t) => t.label.toLowerCase()).join(', ')}.` : 'On, with no change chosen.',
    // Short names for the settings-row capsule: the row already says account or entitlement,
    // so "Accounts created" reads "Created". Names, so Title Case.
    types: types.map((t) => ({
      id: t.id,
      name: t.label.replace(/^(accounts?|entitlements?)\s+/i, '').replace(/\b\w/g, (c) => c.toUpperCase()),
    })),
  };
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
  // A team or user reviewer picked in the dropdown before any is chosen in its drawer.
  const [pendingKinds, setPendingKinds] = React.useState<Partial<Record<OobChangeType, ('teams' | 'users')[]>>>({});

  React.useEffect(() => {
    if (!open) return;
    const d = draftOf(applicationId, subject);
    setDraft(d);
    setSaved(d);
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

  const section = (title: string, description: string | null, body: React.ReactNode) => (
    <section>
      <h3 className={`text-body-sm-strong text-text-primary ${description ? '' : 'mb-2'}`}>{title}</h3>
      {description ? <p className="mb-2 mt-0.5 text-caption text-text-secondary">{description}</p> : null}
      {body}
    </section>
  );


  // A settings row like any other: the label on the left, the choice on the right, and the
  // attribute list attached under it while Custom is chosen.
  const attributeChoice = (
    <SettingsNestedRow
      title="Attributes to Watch"
      description="The account attributes whose changes are held for review."
      subVariant="inline"
      sub={
        draft.watch === 'selected' ? (
          // Its own grey card: the name on the left, the list on the right.
          <SettingsSubOption layout="row" title="Custom Attributes" description="Only changes to these attributes are held.">
            <div className="w-60">
              <MultiSelect
                ariaLabel="Attributes to watch"
                options={[...attributes.filter((a) => a.group === 'standard'), ...attributes.filter((a) => a.group === 'custom')].map((a) => ({
                  value: a.id,
                  label: a.label,
                  // The same two groups as attribute mapping, but only when both exist.
                  group: attributes.some((x) => x.group === 'custom') ? (a.group === 'custom' ? 'Custom Attributes' : 'Predefined Attributes') : undefined,
                }))}
                value={draft.watchedAttributes}
                onChange={(v) => setDraft({ ...draft, watchedAttributes: v })}
                emptyLabel="Select attributes"
                maxChips={1}
                selectAll
                searchable
                searchPlaceholder="Search attributes"
              />
              {noAttributes ? <p className="mt-1.5 text-caption text-danger">Choose at least one attribute, or watch all of them.</p> : null}
            </div>
          </SettingsSubOption>
          
        ) : null
      }
    >
      <div role="radiogroup" aria-label="Attributes to watch" className="flex items-center gap-6">
        <Radio checked={draft.watch === 'all'} onChange={() => setDraft({ ...draft, watch: 'all' })} label={`All Attributes (${attributes.length})`} />
        <Radio checked={draft.watch === 'selected'} onChange={() => setDraft({ ...draft, watch: 'selected' })} label="Custom" />
      </div>
    </SettingsNestedRow>
  );

  const reviewerChoice = (t: (typeof OOB_CHANGE_TYPES)[number]) => {
    const rule = draft.reviewers[t.id]!;
    const pending = pendingKinds[t.id] ?? [];
    const hasTeams = rule.teamIds.length > 0 || pending.includes('teams');
    const hasUsers = rule.userIds.length > 0 || pending.includes('users');
    const options = [
      ...OOB_RECIPIENTS.filter((r) => !recipientUnavailable(t.id, r.id)).map((r) => ({ value: r.id, label: r.label })),
      { value: 'teams', label: 'Governance Team' },
      { value: 'users', label: 'Specific User Identity' },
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
      <SettingsNestedRow
        title="Reviewers"
        description="The people who review each change. Administrators can always review."
        subVariant="inline"
        sub={
          hasTeams || hasUsers ? (
            // Governance teams and users, each its own grey card: name left, picker right.
            // SettingsStack joins them: 4px apart, rounded only on the outer corners.
            <SettingsStack>
              {hasTeams ? (
                <SettingsSubOption layout="row" title="Governance Teams" description="Members of these teams review each change.">
                  <ChipPicker
                    items={teamItems}
                    addLabel="Select Governance Teams"
                    editLabel={`Reviewing governance teams: ${teamItems.map((i) => i.name).join(', ')}. Edit.`}
                    onClick={() => setPicking({ type: t.id, kind: 'teams' })}
                  />
                </SettingsSubOption>
              ) : null}
              {hasUsers ? (
                <SettingsSubOption layout="row" title="Specific User Identities" description="These user identities review each change.">
                  <ChipPicker
                    items={userItems}
                    addLabel="Select User Identities"
                    editLabel={`Reviewing user identities: ${userItems.map((i) => i.name).join(', ')}. Edit.`}
                    onClick={() => setPicking({ type: t.id, kind: 'users' })}
                  />
                </SettingsSubOption>
              ) : null}
            </SettingsStack>
          ) : null
        }
      >
        <div className="w-60">
          <MultiSelect
            ariaLabel={`Reviewers of ${t.label.toLowerCase()}`}
            options={options}
            value={value}
            onChange={change}
            emptyLabel="Administrators only"
            maxChips={1}
          />
        </div>
      </SettingsNestedRow>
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
              {/* Each setting its own white block, the grey well showing between them. */}
              {t.id === 'attribute-changed' ? attributeChoice : null}
              {reviewerChoice(t)}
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
        width={1040}
        icon={<DifferenceOutlined />}
        title={`Out-of-Band Detection on ${eventLabel}`}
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
                null,
                <SettingsStack>{types.map(changeCard)}</SettingsStack>,
              )}
              {noneChosen ? <p className="-mt-4 text-caption text-danger">Turn on at least one change, or turn detection off.</p> : null}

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
        title="Reviewing User Identities"
        subtitle={`These user identities can accept or revert ${pickingLabel}, whoever owns the application.`}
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
