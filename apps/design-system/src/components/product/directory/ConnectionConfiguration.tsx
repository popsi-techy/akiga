'use client';

import * as React from 'react';
import { Button, ChipPicker, SettingsInfoBanner, SettingsNested, SettingsNestedRow, SettingsRow, SettingsStack, StatusChip, Switch, Tooltip, useToast } from '@ds/components';
import { ConnectionEventDrawer, type ConnectionEventSection } from './ConnectionEventDrawer';
import { EventAttributeMappingDrawer } from './EventAttributeMappingDrawer';
import { IdentityClassificationDrawer } from './IdentityClassificationDrawer';
import { OutOfBandEventDrawer, oobEventSummary } from './OutOfBandEventDrawer';
import { oobSetOnEvents, oobSubjectOfEvent, type OobSubject } from '@/data/out-of-band';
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
  const [oobSubject, setOobSubject] = React.useState<OobSubject | null>(null);
  const [oobTick, setOobTick] = React.useState(0);
  const [oobSummary, setOobSummary] = React.useState<Partial<Record<OobSubject, ReturnType<typeof oobEventSummary>>>>({});
  React.useEffect(() => {
    if (!oobOnEvents) return;
    setOobSummary({ account: oobEventSummary(applicationId, 'account'), entitlement: oobEventSummary(applicationId, 'entitlement') });
  }, [oobOnEvents, applicationId, oobTick]);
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
          slot.value === 'accounts-fetch' || (oobOnEvents && oobSubjectOfEvent(slot.value)) ? (
            <SettingsNested>
              {slot.value === 'accounts-fetch' ? (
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
              ) : null}
              {(() => {
                const subject = oobOnEvents ? oobSubjectOfEvent(slot.value) : null;
                if (!subject) return null;
                const sum = oobSummary[subject];
                // DS ChipPicker, like Identity Classification above it: the governed change
                // types as the capsule while detection is on; the Add button while it is off.
                const types = sum?.on ? sum.types : [];
                return (
                  <SettingsNestedRow
                    title="Out-of-Band Detection"
                    description={subject === 'account' ? 'Account changes made outside IGA, held for review.' : 'Entitlement changes made outside IGA, held for review.'}
                  >
                    <ChipPicker
                      items={types}
                      addLabel="Add Detection"
                      editLabel={
                        types.length > 0
                          ? `Out-of-band detection: ${types.map((t) => t.name).join(', ')}. Edit.`
                          : 'Add Out-of-Band Detection'
                      }
                      onClick={() => setOobSubject(subject)}
                    />
                  </SettingsNestedRow>
                );
              })()}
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
  const outbound = EVENT_KINDS.filter((s) => s.direction === 'outbound');

  const eventsToolbar = (
    <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
      <h2 className="text-h5 text-text-primary">Connections</h2>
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
          calls of its own — each event only needs its fields mapped. */}
      <div className="mb-4">
        <SettingsInfoBanner>
          {applicationName} pushes data to IGA over SCIM, so no API calls are needed — only
          attribute mapping per event.
        </SettingsInfoBanner>
      </div>
      <SettingsStack>{SCIM_EVENT_KINDS.map(slotRow)}</SettingsStack>
    </>
  ) : (
    <>
      {/* The inbound calls here are the source list for attribute mapping — flag that
          so the admin knows the two steps are connected. */}
      <div className="mb-4">
        <SettingsInfoBanner>
          Each connection runs one or more API calls, and each API call is configured and mapped
          on its own. Identity classification is set on the Accounts fetch connection and applies to
          every imported user identity.
        </SettingsInfoBanner>
      </div>
      <h3 className="mb-2 text-overline text-text-tertiary">Inbound</h3>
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
        <OutOfBandEventDrawer
          open={oobSubject !== null}
          applicationId={applicationId}
          applicationName={applicationName}
          subject={oobSubject ?? 'account'}
          onClose={() => setOobSubject(null)}
          onSaved={() => {
            setOobTick((t) => t + 1);
            onChanged?.();
          }}
        />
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
