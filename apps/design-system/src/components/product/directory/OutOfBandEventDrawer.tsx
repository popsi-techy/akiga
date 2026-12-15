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
import UndoOutlined from '@mui/icons-material/UndoOutlined';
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
  TextAction,
  useToast,
  Section,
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

const SUBJECTS: OobSubject[] = ['account', 'entitlement'];

/** Every change type of the subject governed, all with the same reviewers: the default setup. */
function uniform(d: Draft, subject: OobSubject) {
  const ids = OOB_CHANGE_TYPES.filter((t) => t.subject === subject).map((t) => t.id);
  if (!ids.every((t) => d.detect[t])) return false;
  // Compare only the roles every type can have, so one a type cannot use does not count.
  const shared = OOB_RECIPIENTS.filter((x) => ids.every((t) => !recipientUnavailable(t, x.id))).map((x) => x.id);
  const key = (t: OobChangeType) => {
    const r = d.reviewers[t]!;
    return JSON.stringify({ ...Object.fromEntries(shared.map((k) => [k, r[k]])), teamIds: r.teamIds, userIds: r.userIds });
  };
  return ids.every((t) => key(t) === key(ids[0]));
}

/** Whether detection is on for either subject. */
export const oobDetectionOn = (applicationId: string) => SUBJECTS.some((s) => draftOf(applicationId, s).on);

/**
 * The one switch on Connections: turns detection on or off for accounts and entitlements together,
 * keeping every other choice for when it comes back on.
 */
export function setOobDetectionOn(applicationId: string, on: boolean) {
  for (const s of SUBJECTS) saveOobSubjectSettings(applicationId, s, { ...draftOf(applicationId, s), on });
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
  all = false,
  onClose,
  onSaved,
}: {
  open: boolean;
  applicationId: string;
  applicationName: string;
  /** The subject shown. Ignored with `all`. */
  subject: OobSubject;
  /** Accounts and Entitlements on one page, each under its heading, saved together: the whole feature in one drawer. */
  all?: boolean;
  onClose: () => void;
  onSaved?: () => void;
}) {
  const toast = useToast();
  const both = () => ({ account: draftOf(applicationId, 'account'), entitlement: draftOf(applicationId, 'entitlement') });
  const [drafts, setDrafts] = React.useState<Record<OobSubject, Draft>>(both);
  const [saved, setSaved] = React.useState<Record<OobSubject, Draft>>(drafts);
  // A reviewer picker open for one change type, or for every type of a subject at once (bulk).
  const [picking, setPicking] = React.useState<{ typeIds: OobChangeType[]; label: string; kind: 'teams' | 'users' } | null>(null);
  // A team or user reviewer picked in the dropdown before any is chosen in its drawer, by target.
  const [pendingKinds, setPendingKinds] = React.useState<Record<string, ('teams' | 'users')[]>>({});
  // Per subject: the per-change settings shown (Customize), or one setting for every change.
  const [custom, setCustom] = React.useState<Record<OobSubject, boolean>>({ account: false, entitlement: false });

  React.useEffect(() => {
    if (!open) return;
    const d = both();
    setDrafts(d);
    setSaved(d);
    setPendingKinds({});
    // Open on Customize only where the saved setup is not already one setting for every change.
    setCustom({ account: d.account.on && !uniform(d.account, 'account'), entitlement: d.entitlement.on && !uniform(d.entitlement, 'entitlement') });
  }, [open, applicationId, subject]);

  const attributes = React.useMemo(() => (open ? mappedWatchableAttributes(applicationId) : []), [open, applicationId]);
  const teams = React.useMemo(() => (picking?.kind === 'teams' ? listGovernanceTeamRows() : []), [picking]);
  const people = React.useMemo(() => (picking?.kind === 'users' ? listUserIdentities().filter((u) => u.status === 'active') : []), [picking]);
  const teamName = React.useMemo(() => new Map(listGovernanceTeamRows().map((t) => [t.id, t.name])), []);
  const userName = React.useMemo(() => new Map(listUserIdentities().map((u) => [u.id, u.name])), []);

  const noneChosenIn = (s: OobSubject) => drafts[s].on && !OOB_CHANGE_TYPES.some((t) => t.subject === s && drafts[s].detect[t.id]);
  const noAttributesIn = (s: OobSubject) => {
    const d = drafts[s];
    return d.on && s === 'account' && Boolean(d.detect['attribute-changed']) && d.watch === 'selected' && d.watchedAttributes.length === 0;
  };
  // With `all` both subjects save together, so either one's gap blocks Save.
  const shown = all ? SUBJECTS : [subject];
  const blocked = shown.some((s) => noneChosenIn(s) || noAttributesIn(s));
  const dirty = shown.some((s) => !same(drafts[s], saved[s]));

  const save = () => {
    for (const s of shown) if (!same(drafts[s], saved[s])) saveOobSubjectSettings(applicationId, s, drafts[s]);
    toast.success(shown.some((s) => drafts[s].on) ? 'Out-of-band detection saved.' : 'Out-of-band detection turned off.');
    onSaved?.();
    onClose();
  };

  /** One subject's setup: its switch and, while on, the change types it governs. */
  const view = (s: OobSubject, headed: boolean) => {
    const draft = drafts[s];
    const setDraft = (d: Draft) => setDrafts((prev) => ({ ...prev, [s]: d }));
    const eventLabel = eventKindMeta(OOB_SUBJECT_EVENT[s]).label;
    const types = OOB_CHANGE_TYPES.filter((t) => t.subject === s);
    const noneChosen = noneChosenIn(s);
    const noAttributes = noAttributesIn(s);

    const setDetect = (t: OobChangeType, on: boolean) => setDraft({ ...draft, detect: { ...draft.detect, [t]: on } });
    const toggleAttribute = (id: string, on: boolean) =>
      setDraft({ ...draft, watchedAttributes: on ? [...draft.watchedAttributes, id] : draft.watchedAttributes.filter((a) => a !== id) });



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

    /**
     * The reviewer setting for one change type, or for every type of the subject at once (`bulk`):
     * bulk shows the first type's reviewers and writes the choice to all of them.
     */
    const reviewerChoice = (target: { id: string; label: string; typeIds: OobChangeType[]; bulk?: boolean }) => {
      const rule = draft.reviewers[target.typeIds[0]]!;
      const pending = pendingKinds[target.id] ?? [];
      // A role is offered when any of the types can use it; it is written only where it can.
      const usable = (r: (typeof OOB_RECIPIENTS)[number]) => target.typeIds.some((t) => !recipientUnavailable(t, r.id));
      const hasTeams = rule.teamIds.length > 0 || pending.includes('teams');
      const hasUsers = rule.userIds.length > 0 || pending.includes('users');
      const options = [
        ...OOB_RECIPIENTS.filter(usable).map((r) => ({ value: r.id, label: r.label })),
        { value: 'teams', label: 'Governance Team' },
        { value: 'users', label: 'Specific User Identity' },
      ];
      const value = [
        ...OOB_RECIPIENTS.filter((r) => usable(r) && target.typeIds.some((t) => !recipientUnavailable(t, r.id) && draft.reviewers[t]![r.id])).map((r) => r.id as string),
        ...(hasTeams ? ['teams'] : []),
        ...(hasUsers ? ['users'] : []),
      ];
      const change = (next: string[]) => {
        const reviewers = { ...draft.reviewers };
        for (const t of target.typeIds) {
          const patch: Partial<OobNotifyRule> = {};
          for (const r of OOB_RECIPIENTS) if (!recipientUnavailable(t, r.id)) patch[r.id] = next.includes(r.id);
          if (!next.includes('teams')) patch.teamIds = [];
          else if (target.bulk) patch.teamIds = rule.teamIds;
          if (!next.includes('users')) patch.userIds = [];
          else if (target.bulk) patch.userIds = rule.userIds;
          reviewers[t] = { ...reviewers[t]!, ...patch };
        }
        setDraft({ ...draft, reviewers });
        setPendingKinds({ ...pendingKinds, [target.id]: (['teams', 'users'] as const).filter((k) => next.includes(k)) });
      };
      const teamItems = rule.teamIds.map((id) => ({ id, name: teamName.get(id) ?? id }));
      const userItems = rule.userIds.map((id) => ({ id, name: userName.get(id) ?? id }));
      return (
        <SettingsNestedRow
          title="Reviewers"
          description={target.bulk ? 'Review every change below. Administrators can always review.' : 'The people who review each change. Administrators can always review.'}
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
                      onClick={() => setPicking({ typeIds: target.typeIds, label: target.label, kind: 'teams' })}
                    />
                  </SettingsSubOption>
                ) : null}
                {hasUsers ? (
                  <SettingsSubOption layout="row" title="Specific User Identities" description="These user identities review each change.">
                    <ChipPicker
                      items={userItems}
                      addLabel="Select User Identities"
                      editLabel={`Reviewing user identities: ${userItems.map((i) => i.name).join(', ')}. Edit.`}
                      onClick={() => setPicking({ typeIds: target.typeIds, label: target.label, kind: 'users' })}
                    />
                  </SettingsSubOption>
                ) : null}
              </SettingsStack>
            ) : null
          }
        >
          <div className="w-60">
            <MultiSelect
              ariaLabel={`Reviewers of ${target.label}`}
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
                {reviewerChoice({ id: t.id, label: t.label.toLowerCase(), typeIds: [t.id] })}
              </SettingsNested>
            ) : null
          }
        >
          <Switch checked={on} onChange={(_, v) => setDetect(t.id, v)} inputProps={{ 'aria-label': `Govern ${t.label.toLowerCase()}` }} />
        </SettingsRow>
      );
    };

    const detectRow = (
      <SettingsRow
        surface="subtle"
        title={headed ? (s === 'account' ? 'Detect Account Changes' : 'Detect Entitlement Changes') : 'Detect Out-of-Band Changes'}
        description={`After each ${eventLabel} sync, compare ${applicationName} with what IGA provisioned and hold every difference for review.`}
      >
        <Switch
          checked={draft.on}
          onChange={(_, on) =>
            // On with nothing chosen yet governs every change: the default, refined under Customize.
            setDraft(on && !types.some((t) => draft.detect[t.id]) ? { ...draft, on, detect: { ...draft.detect, ...Object.fromEntries(types.map((t) => [t.id, true])) } } : { ...draft, on })
          }
          inputProps={{ 'aria-label': `Detect out-of-band changes on ${eventLabel}` }}
        />
      </SettingsRow>
    );
    const subjectWord = s === 'account' ? 'account' : 'entitlement';
    // The default: every change governed, one reviewer setting for all. Customize shows each change.
    const defaultSetup = (
      <SettingsStack>
        <SettingsRow
          surface="subtle"
          title={`All ${subjectWord === 'account' ? 'Account' : 'Entitlement'} Changes (${types.length})`}
          description={types.map((t) => t.label).join(', ')}
          nested={<SettingsNested>{reviewerChoice({ id: `bulk-${s}`, label: `all ${subjectWord} changes`, typeIds: types.map((t) => t.id), bulk: true })}</SettingsNested>}
        >
          <Button variant="secondary" size="sm" onClick={() => setCustom((c) => ({ ...c, [s]: true }))}>
            Customize
          </Button>
        </SettingsRow>
      </SettingsStack>
    );
    // Back to the default: every change on, all given the first change's reviewers. Only the draft
    // changes, so Cancel still restores the saved per-change setup.
    const useOneSetting = () => {
      const first = draft.reviewers[types[0].id]!;
      setDraft({
        ...draft,
        detect: { ...draft.detect, ...Object.fromEntries(types.map((t) => [t.id, true])) },
        reviewers: { ...draft.reviewers, ...Object.fromEntries(types.map((t) => [t.id, { ...first }])) },
      });
      setCustom((c) => ({ ...c, [s]: false }));
    };
    const changes = custom[s] ? (
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-3">
          <p className="text-caption text-text-secondary">Each change has its own settings.</p>
          <TextAction icon={<UndoOutlined />} onClick={useOneSetting} ariaLabel={`Use one setting for all ${subjectWord} changes`}>
            Use One Setting for All
          </TextAction>
        </div>
        <SettingsStack>{types.map(changeCard)}</SettingsStack>
      </div>
    ) : (
      defaultSetup
    );
    const noneMessage = noneChosen ? (
      // Helper text sits 4px under the control it is about (ADR-0050).
      <p role="alert" className="mt-1 text-caption text-danger">
        Turn on at least one change, or turn detection off.
      </p>
    ) : null;
    const offBanner = (
      <InfoBanner
        tone="info"
        title="Detection Is Off"
        description={`${eventLabel} still brings changes into IGA, but nothing is held for review. Your choices are kept for when you turn it back on.`}
      />
    );
    // Headed: one section per subject on a single page, its switch first, then its changes.
    if (headed)
      return (
        <Section key={s} title={s === 'account' ? 'Accounts' : 'Entitlements'}>
          <div className="space-y-3">
            {detectRow}
            {draft.on ? (
              <div>
                {changes}
                {noneMessage}
              </div>
            ) : (
              offBanner
            )}
          </div>
        </Section>
      );
    return (
      <>
        {detectRow}
        {draft.on ? (
          <Section title="Changes to Govern">
            {changes}
            {noneMessage}
          </Section>
        ) : (
          offBanner
        )}
      </>
    );
  };

  /** The pickers sit outside the views, so they find the subject from the change types. */
  const subjectOf = (t: OobChangeType) => OOB_CHANGE_TYPES.find((x) => x.id === t)!.subject;
  const setRules = (typeIds: OobChangeType[], patch: Partial<OobNotifyRule>) => {
    const subj = subjectOf(typeIds[0]);
    setDrafts((prev) => {
      const reviewers = { ...prev[subj].reviewers };
      for (const t of typeIds) reviewers[t] = { ...reviewers[t]!, ...patch };
      return { ...prev, [subj]: { ...prev[subj], reviewers } };
    });
  };
  const pickedIds = (kind: 'teamIds' | 'userIds') => (picking ? drafts[subjectOf(picking.typeIds[0])].reviewers[picking.typeIds[0]]![kind] : []);

  const singleEvent = eventKindMeta(OOB_SUBJECT_EVENT[subject]).label;

  const pickingLabel = picking?.label ?? '';

  return (
    <>
      <Drawer
        open={open}
        onClose={onClose}
        width={1040}
        icon={<DifferenceOutlined />}
        title={all ? 'Approval for Inbound Changes' : `Out-of-Band Detection on ${singleEvent}`}
        subtitle={
          all
            ? `Changes made directly in ${applicationName}, outside IGA, held for approval before they sync.`
            : `Changes made to ${subject === 'account' ? 'accounts' : 'entitlements and their assignments'} directly in ${applicationName}, found when ${singleEvent} runs.`
        }
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={save} disabled={!dirty || blocked}>
              Save
            </Button>
          </div>
        }
      >
        {all ? SUBJECTS.map((s) => view(s, true)) : view(subject, false)}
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
        selectedIds={pickedIds('teamIds')}
        allowEmpty
        emptyConfirmLabel="Remove Teams"
        onApply={(ids) => {
          if (picking) setRules(picking.typeIds, { teamIds: ids });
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
        selectedIds={pickedIds('userIds')}
        allowEmpty
        emptyConfirmLabel="Remove Users"
        onApply={(ids) => {
          if (picking) setRules(picking.typeIds, { userIds: ids });
          setPicking(null);
        }}
        showRisk={false}
      />
    </>
  );
}
