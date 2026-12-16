'use client';

import { SyncTypeChip } from './SyncTypeChip';
import * as React from 'react';
import DoneAllOutlined from '@mui/icons-material/DoneAllOutlined';
import { Button, ChipPicker, Dialog, InfoTip, SettingsNested, SettingsNestedRow, SettingsRow, SettingsStack, StatusChip, Switch, Tooltip, useToast } from '@ds/components';
import { ConnectionEventDrawer, type ConnectionEventSection } from './ConnectionEventDrawer';
import { EventAttributeMappingDrawer } from './EventAttributeMappingDrawer';
import { IdentityClassificationDrawer } from './IdentityClassificationDrawer';
import { OutOfBandEventDrawer, oobApprovalSummary } from './OutOfBandEventDrawer';
import {
  OOB_CHANGE_TYPES, getOobSettings, oobApprovalPolicy, oobPendingToAutoApprove, oobSetOnEvents, saveOobApproval, type OobApprovalPolicy, type OobChangeType } from '@/data/out-of-band';
import { IDENTITY_TYPES, getIdentityClassification } from '@/data/identity-classification';
import {
  EVENT_KINDS,
  IGA_ATTRIBUTES,
  SCIM_EVENT_KINDS,
  listConnectionEvents,
  missingPieces,
  saveConnectionEvent,
  type ConnectionEvent,
  type EventKind,
} from '@/data/connection-events';
import { type AppAuthorization } from '@/data/provisioning-auth';
import { applicationIsScimProvisioned } from '@/data/scim-inbound';

const ATTRIBUTE_LABEL = new Map(
  Object.values(IGA_ATTRIBUTES).flatMap((list) => list.map((a) => [a.value, a.label] as const)),
);

/**
 * Connection Configuration — the calls IGA makes once it can sign in.
 *
 * The catalog is fixed: one inbound/outbound row per event type on REST
 * connectors. Configure opens that type's drawer. Enable and disable live on
 * Manage connections so this surface stays setup, not run/pause.
 *
 * SCIM/UMAPI types show three slots — User import, Group Import, Group membership — each
 * with its mapping drawer and its run/pause switch, saved together. Identity
 * classification is a nested sub-row under the account-import event on both. Neither type has a separate Attribute
 * mapping or Manage connections page any more.
 */
export function ConnectionConfiguration({
  applicationId,
  applicationName,
  authorizations,
  onChanged,
}: {
  applicationId: string;
  applicationName: string;
  authorizations: AppAuthorization[];
  onChanged?: () => void;
}) {
  const toast = useToast();
  const [rows, setRows] = React.useState<ConnectionEvent[]>([]);
  const [drawerKind, setDrawerKind] = React.useState<EventKind | null>(null);
  /** Which part the API-call drawer opens on; the row's calls picker lands on the call configuration. */
  const [drawerSection, setDrawerSection] = React.useState<ConnectionEventSection>('request');
  const openDrawer = (kind: EventKind, section: ConnectionEventSection) => {
    setDrawerSection(section);
    setDrawerKind(kind);
  };
  const [mappingKind, setMappingKind] = React.useState<EventKind | null>(null);
  const [classifyOpen, setClassifyOpen] = React.useState(false);
  // Out-of-band detection set up on the fetch that finds the changes (prototype: OutOfBandTest).
  const oobOnEvents = oobSetOnEvents(applicationId);
  // Inbound change approval: off (approve all automatically) or on (review the chosen change types) (per change type, in its drawer).
  const [oobPolicy, setOobPolicy] = React.useState<OobApprovalPolicy>('manage');
  const [oobSummaryText, setOobSummaryText] = React.useState('');
  const [oobReviewed, setOobReviewed] = React.useState<{ id: string; name: string }[]>([]);
  const [oobDrawerOpen, setOobDrawerOpen] = React.useState(false);
  const [oobConfirmAuto, setOobConfirmAuto] = React.useState<number | null>(null);
  const refreshOob = React.useCallback(() => {
    if (!oobOnEvents) return;
    setOobPolicy(oobApprovalPolicy(getOobSettings(applicationId)));
    setOobSummaryText(oobApprovalSummary(applicationId));
    const detect = getOobSettings(applicationId).detection.detect;
    setOobReviewed(OOB_CHANGE_TYPES.filter((t) => detect[t.id]).map((t) => ({ id: t.id, name: t.changeLabel })));
  }, [oobOnEvents, applicationId]);
  React.useEffect(() => refreshOob(), [refreshOob]);
  const saveOobPolicy = (policy: OobApprovalPolicy, fresh = false) => {
    const s = getOobSettings(applicationId);
    saveOobApproval(applicationId, {
      policy,
      // Fresh: no change type chosen, and attribute changes watch every attribute until narrowed.
      detect: fresh ? (Object.fromEntries(OOB_CHANGE_TYPES.map((t) => [t.id, false])) as Record<OobChangeType, boolean>) : s.detection.detect,
      watch: fresh ? 'all' : s.detection.watch,
      watchedAttributes: s.detection.watchedAttributes,
      reviewers: s.notifications,
    });
    refreshOob();
    onChanged?.();
  };
  const setAutoApproveAll = () => {
    saveOobPolicy('auto');
    setOobConfirmAuto(null);
    toast.success('Inbound changes are now accepted automatically.');
  };
  // Back to review: nothing is approved by it, so no confirmation, and no drawer either. The
  // review setup kept from before applies at once; the nested row says what it is and opens it.
  const setReviewMode = () => {
    if (oobPolicy === 'manage') return;
    // First time on: nothing is chosen yet, so the picker starts empty for the admin to fill.
    if (!getOobSettings(applicationId).detection.reviewConfigured) {
      saveOobPolicy('manage', true);
      return;
    }
    saveOobPolicy('manage');
    toast.success('Inbound changes now follow your review setup.');
  };
  // Read after mount (localStorage): the default type first, then the other types its rules assign.
  const [classificationTypes, setClassificationTypes] = React.useState<{ id: string; name: string }[]>([]);
  const refreshClassified = React.useCallback(() => {
    const c = getIdentityClassification(applicationId);
    if (c.defaultIdentityType === '') return setClassificationTypes([]);
    const values = [c.defaultIdentityType, ...c.rules.map((r) => r.identityType)].filter(
      (v, i, all) => v !== '' && all.indexOf(v) === i,
    );
    setClassificationTypes(
      values.map((v) => ({ id: v, name: IDENTITY_TYPES.find((t) => t.value === v)?.label ?? v })),
    );
  }, [applicationId]);
  React.useEffect(() => refreshClassified(), [refreshClassified]);
  const [scimProvisioned, setScimProvisioned] = React.useState(false);
  // Pending run/pause toggles, saved together — on both REST and SCIM.
  const [pending, setPending] = React.useState<Partial<Record<EventKind, boolean>>>({});
  React.useEffect(() => {
    setScimProvisioned(applicationIsScimProvisioned(applicationId));
  }, [applicationId]);

  const refresh = React.useCallback(() => setRows(listConnectionEvents(applicationId)), [applicationId]);
  React.useEffect(() => refresh(), [refresh]);

  const eventsFor = (kind: EventKind) => rows.filter((r) => r.kind === kind);

  // Run/pause an event kind — off keeps the calls, they just stop firing.
  const savedOn = (kind: EventKind) => eventsFor(kind).some((e) => e.enabled);
  const isOn = (kind: EventKind) => pending[kind] ?? savedOn(kind);
  const dirty = Object.keys(pending).length;
  const toggleSlot = (kind: EventKind, on: boolean) => {
    if (eventsFor(kind).length === 0) return;
    setPending((p) => {
      const next = { ...p };
      if (on === savedOn(kind)) delete next[kind];
      else next[kind] = on;
      return next;
    });
  };
  const saveToggles = () => {
    let changed = 0;
    for (const [kind, on] of Object.entries(pending) as [EventKind, boolean][]) {
      for (const e of eventsFor(kind)) {
        saveConnectionEvent({ ...e, enabled: on });
        changed += 1;
      }
    }
    setPending({});
    refresh();
    onChanged?.();
    toast.success(
      changed === 0
        ? 'Nothing to save.'
        : `${changed} ${changed === 1 ? 'call' : 'calls'} updated. Takes effect on the next sync.`,
    );
  };

  /** Each mapped row named by its IGA attribute (catalog label, else the custom name or expression). */
  const mappedAttributes = (events: ConnectionEvent[]) =>
    events.flatMap((e) =>
      e.attributes.map((m) => ({
        id: m.id,
        name:
          m.expression.trim() !== ''
            ? m.expression.trim()
            : ATTRIBUTE_LABEL.get(m.igaAttribute) ?? (m.igaAttribute || m.applicationField),
      })),
    );

  /**
   * The row's state, rolled up from its calls — each call needs its configuration and its
   * mapping. Shown beside the title so an unfinished call is visible without opening it.
   */
  const rollup = (events: ConnectionEvent[]) => {
    if (events.length === 0) return { intent: 'neutral' as const, label: 'Not Added' };
    const incomplete = events.filter((e) => missingPieces(e).length > 0).length;
    return incomplete === 0
      ? { intent: 'success' as const, label: 'Configured' }
      : { intent: 'warning' as const, label: `${incomplete} of ${events.length} incomplete` };
  };

  const slotRow = (slot: { value: EventKind; label: string; description?: string }) => {
    const events = eventsFor(slot.value);
    const open = drawerKind === slot.value;
    const mapped = events.reduce((n, e) => n + e.attributes.length, 0);
    const configured = mapped > 0;
    return (
      <SettingsRow
        key={slot.value}
        surface="subtle"
        title={slot.label}
        description={slot.description}
        titleAdornment={
          scimProvisioned ? undefined : (() => {
            const st = rollup(events);
            return <StatusChip intent={st.intent} label={st.label} />;
          })()
        }
        // The event that imports accounts carries Identity classification as its sub-setting:
        // the type each imported user identity gets. It is the application's, set here because this
        // is where accounts come in.
        nested={
          slot.value === 'accounts-fetch' ? (
            <SettingsNested>
              <SettingsNestedRow
                title="Identity Classification"
                description="The type each imported user identity gets."
              >
                {/* DS ChipPicker, as on the correlation rule: the default type, then +n for the
                    other types the rules assign. Empty is the Add button. */}
                <ChipPicker
                  items={classificationTypes}
                  addLabel="Add Identity Type"
                  editLabel={
                    classificationTypes.length > 0
                      ? `Identity classification: ${classificationTypes.map((t) => t.name).join(', ')}. Edit.`
                      : 'Add Identity Classification'
                  }
                  onClick={() => setClassifyOpen(true)}
                />
              </SettingsNestedRow>
            </SettingsNested>
          ) : undefined
        }
      >
        {/* REST rows carry a rolled-up status beside the title; the control is the calls picker. */}
        {scimProvisioned ? (
          <>
            {/* SCIM events have nothing to set but the mapping: the first mapped IGA
                attribute, +n for the rest. Empty until a field is mapped. */}
            <ChipPicker
              compact
              items={mappedAttributes(events)}
              addLabel="Map Attributes"
              editLabel={
                configured
                  ? `Attribute mapping for ${slot.label}: ${mappedAttributes(events).map((a) => a.name).join(', ')}. Edit.`
                  : `Map attributes for ${slot.label}`
              }
              onClick={() => setMappingKind(slot.value)}
            />
            {/* Run/pause, as on Manage connections before it was folded in here. Waits
                until the event exists — configuring its mapping creates it. */}
            {(() => {
              const exists = events.length > 0;
              const on = isOn(slot.value);
              const sw = (
                <Switch
                  checked={on}
                  disabled={!exists}
                  onChange={(e) => toggleSlot(slot.value, e.target.checked)}
                  inputProps={{
                    'aria-label': exists ? `${on ? 'Pause' : 'Run'} ${slot.label}` : `${slot.label} is not set up yet`,
                  }}
                />
              );
              return exists ? (
                sw
              ) : (
                <Tooltip title="Configure the mapping first to run this event.">
                  <span className="inline-flex">{sw}</span>
                </Tooltip>
              );
            })()}
          </>
        ) : (
          <>
            {/* DS ChipPicker: the first API call's name, +n for the rest, and a pencil —
                one control that opens the API call drawer. Empty is Add API call. */}
            <ChipPicker
              items={events.map((e) => ({ id: e.id, name: e.name }))}
              addLabel="Add API Call"
              compact
              editLabel={
                events.length > 0
                  ? `${slot.label} API calls: ${events.map((e) => e.name).join(', ')}. Edit.`
                  : `Add API call for ${slot.label}`
              }
              onClick={() => (open ? setDrawerKind(null) : openDrawer(slot.value, 'request'))}
            />
            {/* Run/pause the whole event, on the trailing edge — every call at once; each call
                also has its own switch inside the drawer. Disabled until a call exists. */}
            {(() => {
              const configured = events.length > 0;
              const on = isOn(slot.value);
              const sw = (
                <Switch
                  checked={on}
                  disabled={!configured}
                  onChange={(e) => toggleSlot(slot.value, e.target.checked)}
                  inputProps={{
                    'aria-label': configured
                      ? `${on ? 'Pause' : 'Run'} ${slot.label}`
                      : `${slot.label} has no API call to run yet`,
                  }}
                />
              );
              return configured ? (
                <Tooltip title={`Turns every ${slot.label} call ${on ? 'off' : 'on'}.`}>
                  <span className="inline-flex">{sw}</span>
                </Tooltip>
              ) : (
                <Tooltip title="Add an API call first to run this event.">
                  <span className="inline-flex">{sw}</span>
                </Tooltip>
              );
            })()}
          </>
        )}
      </SettingsRow>
    );
  };

  const inbound = EVENT_KINDS.filter((s) => s.direction === 'inbound');

  // Inbound change approval: a card with the other inbound connections. Detection always runs on
  // each fetch sync; the card says whether what it finds is approved automatically or managed per
  // change type (held for review where Requires Review is on).
  // Shown once an inbound fetch runs: with nothing fetched there are no inbound changes to review.
  const inboundOn = inbound.some((s) => isOn(s.value));
  const approvalRow = oobOnEvents && inboundOn ? (
    <SettingsRow
      key="inbound-approval"
      surface="info"
      title="Review Inbound Changes"
      description={
        oobPolicy === 'manage'
          ? `A change found in ${applicationName} that IGA did not make becomes a task for a reviewer to accept or revert.`
          : `Changes found in ${applicationName} that IGA did not make are accepted automatically, with no task.`
      }
      nested={
        oobPolicy === 'manage' ? (
          <SettingsNested>
            <SettingsNestedRow title="Tasks That Need Review" description={oobSummaryText}>
              <ChipPicker
                items={oobReviewed}
                addLabel="Select Tasks"
                editLabel={`Tasks that need review: ${oobReviewed.map((t) => t.name).join(', ')}. Edit.`}
                onClick={() => setOobDrawerOpen(true)}
              />
            </SettingsNestedRow>
          </SettingsNested>
        ) : undefined
      }
    >
      {/* Manual: a reviewer decides each change. Auto: changes are accepted as they arrive. */}
      <SyncTypeChip trigger={oobPolicy === 'manage' ? 'manual' : 'auto'} />
      {/* Off approves pending changes too, so it confirms first; on applies the kept setup at once. */}
      <Switch
        checked={oobPolicy === 'manage'}
        onChange={(_, on) => {
          if (on) return setReviewMode();
          const st = getOobSettings(applicationId);
          setOobConfirmAuto(oobPendingToAutoApprove(applicationId, { policy: 'auto', detect: st.detection.detect }).length);
        }}
        inputProps={{ 'aria-label': 'Review inbound changes' }}
      />
    </SettingsRow>
  ) : null;
  const outbound = EVENT_KINDS.filter((s) => s.direction === 'outbound');

  const eventsToolbar = (
    <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
      <div className="flex items-center gap-1.5">
        <h2 className="text-h5 text-text-primary">Connections</h2>
        {/* How connections work, kept beside the heading rather than as a banner over the list. */}
        <InfoTip
          placement="bottom-start"
          label="About connections"
          // A string, so the DS label tooltip (dark), not a details card.
          content={
            scimProvisioned
              ? `${applicationName} pushes data to IGA over SCIM, so no API calls are needed, only attribute mapping per event.`
              : 'Each connection runs one or more API calls, and each API call is configured and mapped on its own. Identity classification is set on the Accounts fetch connection and applies to every imported user identity.'
          }
        />
      </div>
        <>
          <p role="status" className="text-body-sm text-text-secondary">
            {dirty > 0 && `${dirty} unsaved ${dirty === 1 ? 'change' : 'changes'}`}
          </p>
          <div className="ml-auto">
            <Button disabled={dirty === 0} onClick={saveToggles}>
              Save Changes
            </Button>
          </div>
        </>
    </div>
  );

  const eventsStacks = scimProvisioned ? (
    <>
      {/* Why there is no "Add API call" here: a SCIM app pushes to IGA, so IGA makes no
          calls of its own; each event only needs its fields mapped (see the heading's info tip). */}
      <SettingsStack>{SCIM_EVENT_KINDS.map(slotRow)}</SettingsStack>
    </>
  ) : (
    <>
      <h3 className="mb-2 text-overline text-text-tertiary">Inbound</h3>
      {/* Not a connection: a policy over what the inbound fetches find, so it leads Inbound, on its own. */}
      {approvalRow ? <div className="mb-3">{approvalRow}</div> : null}
      <SettingsStack>{inbound.map(slotRow)}</SettingsStack>
      <h3 className="mb-2 mt-5 text-overline text-text-tertiary">Outbound</h3>
      <SettingsStack>{outbound.map(slotRow)}</SettingsStack>
    </>
  );

  return (
    <div className="flex h-full min-h-0 flex-col">
      {eventsToolbar}
      <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">{eventsStacks}</div>

      <ConnectionEventDrawer
        open={drawerKind !== null}
        startSection={drawerSection}
        kind={drawerKind}
        events={drawerKind ? eventsFor(drawerKind) : []}
        applicationId={applicationId}
        applicationName={applicationName}
        authorizations={authorizations}
        onClose={() => setDrawerKind(null)}
        onChanged={() => {
          refresh();
          onChanged?.();
        }}
      />

      {oobOnEvents ? (
        <>
          <OutOfBandEventDrawer
            open={oobDrawerOpen}
            applicationId={applicationId}
            applicationName={applicationName}
            onClose={() => setOobDrawerOpen(false)}
            onSaved={() => {
              refreshOob();
              onChanged?.();
            }}
          />
          <Dialog
            open={oobConfirmAuto !== null}
            onClose={() => setOobConfirmAuto(null)}
            title="Stop Reviewing Inbound Changes?"
            confirmLabel="Stop Reviewing"
            onConfirm={setAutoApproveAll}
          >
            {`Changes made directly in ${applicationName} will be accepted without review. `}
            {oobConfirmAuto
              ? `${oobConfirmAuto} pending ${oobConfirmAuto === 1 ? 'change is' : 'changes are'} accepted too. `
              : ''}
            Your review setup is kept for when you turn review back on.
          </Dialog>
        </>
      ) : null}

      <IdentityClassificationDrawer
        open={classifyOpen}
        applicationId={applicationId}
        applicationName={applicationName}
        onClose={() => setClassifyOpen(false)}
        onSaved={() => {
          refreshClassified();
          onChanged?.();
        }}
      />

      <EventAttributeMappingDrawer
        open={mappingKind !== null}
        kind={mappingKind}
        applicationId={applicationId}
        applicationName={applicationName}
        onClose={() => setMappingKind(null)}
        onChanged={() => {
          refresh();
          onChanged?.();
        }}
      />
    </div>
  );
}
