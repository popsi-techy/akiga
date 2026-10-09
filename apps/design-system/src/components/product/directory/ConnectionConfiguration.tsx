'use client';

import * as React from 'react';
import { Button, SettingsInfoBanner, SettingsNested, SettingsNestedRow, SettingsRow, SettingsStack, Switch, Tooltip, useToast } from '@ds/components';
import { ConnectionEventDrawer, type ConnectionEventSection } from './ConnectionEventDrawer';
import { EventAttributeMappingDrawer } from './EventAttributeMappingDrawer';
import { IdentityClassificationDrawer } from './IdentityClassificationDrawer';
import { getIdentityClassification } from '@/data/identity-classification';
import {
  EVENT_KINDS,
  SCIM_EVENT_KINDS,
  listConnectionEvents,
  saveConnectionEvent,
  type ConnectionEvent,
  type EventKind,
} from '@/data/connection-events';
import { type AppAuthorization } from '@/data/provisioning-auth';
import { applicationIsScimProvisioned } from '@/data/scim-inbound';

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
  /** Which tab the API-call drawer opens on: Edit lands on Request, Map attributes on mapping. */
  const [drawerSection, setDrawerSection] = React.useState<ConnectionEventSection>('request');
  const openDrawer = (kind: EventKind, section: ConnectionEventSection) => {
    setDrawerSection(section);
    setDrawerKind(kind);
  };
  const [mappingKind, setMappingKind] = React.useState<EventKind | null>(null);
  const [classifyOpen, setClassifyOpen] = React.useState(false);
  // Read after mount (localStorage) — Edit once a default type is set, Configure until then.
  const [classified, setClassified] = React.useState(false);
  const refreshClassified = React.useCallback(
    () => setClassified(getIdentityClassification(applicationId).defaultIdentityType !== ''),
    [applicationId],
  );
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

  const slotRow = (slot: { value: EventKind; label: string; description?: string }) => {
    const events = eventsFor(slot.value);
    const open = drawerKind === slot.value;
    const mapped = events.reduce((n, e) => n + e.attributes.length, 0);
    const configured = mapped > 0;
    // The button carries the count — "Edit 3 APIs" — so the row needs no status chip.
    const apiCount = `${events.length} ${events.length === 1 ? 'API' : 'APIs'}`;
    return (
      <SettingsRow
        key={slot.value}
        surface="subtle"
        title={slot.label}
        description={slot.description}
        // The event that imports accounts carries Identity classification as its sub-setting:
        // the type each imported person gets. It is the application's, set here because this
        // is where accounts come in.
        nested={
          slot.value === 'accounts-fetch' ? (
            <SettingsNested>
              <SettingsNestedRow
                title="Identity classification"
                description="The identity type each imported person gets."
              >
                <Button
                  variant="secondary"
                  size="xs"
                  aria-label={`${classified ? 'Edit' : 'Configure'} identity classification`}
                  onClick={() => setClassifyOpen(true)}
                >
                  {classified ? 'Edit' : 'Configure'}
                </Button>
              </SettingsNestedRow>
            </SettingsNested>
          ) : undefined
        }
      >
        {/* No status chip: whether a row is set up is said by its button — Edit once
            something is configured, Configure while nothing is. */}
        {scimProvisioned ? (
          <>
            <Button
              variant="secondary"
              size="xs"
              aria-label={`${configured ? 'Edit' : 'Configure'} attribute mapping for ${slot.label}`}
              onClick={() => setMappingKind(slot.value)}
            >
              {configured ? 'Edit' : 'Configure'}
            </Button>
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
            {/* The same drawer, opened on the Attribute mapping tab. Waits for a call to map. First, so the
                row reads Map attributes · Edit · switch. */}
            {events.length > 0 ? (
              <Button
                variant="secondary"
                size="xs"
                aria-label={`Map attributes for ${slot.label}`}
                onClick={() => openDrawer(slot.value, 'mapping')}
              >
                Map attributes
              </Button>
            ) : (
              <Tooltip title="Add an API call first to map its attributes.">
                <span className="inline-flex">
                  <Button variant="secondary" size="xs" disabled aria-label={`Map attributes for ${slot.label}`}>
                    Map attributes
                  </Button>
                </span>
              </Tooltip>
            )}
            <Button
              variant="secondary"
              size="xs"
              aria-label={events.length > 0 ? `Edit ${apiCount} for ${slot.label}` : `Configure ${slot.label}`}
              aria-expanded={open}
              onClick={() => (open ? setDrawerKind(null) : openDrawer(slot.value, 'request'))}
              sx={
                open
                  ? {
                      borderColor: 'var(--ds-color-brand-primary)',
                      backgroundColor: 'var(--ds-color-surface-default)',
                      '&:hover': {
                        borderColor: 'var(--ds-color-brand-primary)',
                        backgroundColor: 'var(--ds-color-surface-default)',
                      },
                    }
                  : undefined
              }
            >
              {events.length > 0 ? `Edit ${apiCount}` : 'Configure'}
            </Button>
            {/* Run/pause the event, on the trailing edge. Disabled until a call exists. */}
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
                sw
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
      <h2 className="text-h5 text-text-primary">Events</h2>
        <>
          <p role="status" className="text-body-sm text-text-secondary">
            {dirty > 0 && `${dirty} unsaved ${dirty === 1 ? 'change' : 'changes'}`}
          </p>
          <div className="ml-auto">
            <Button disabled={dirty === 0} onClick={saveToggles}>
              Save changes
            </Button>
          </div>
        </>
    </div>
  );

  const eventsStacks = scimProvisioned ? (
    <SettingsStack>{SCIM_EVENT_KINDS.map(slotRow)}</SettingsStack>
  ) : (
    <>
      {/* The inbound calls here are the source list for attribute mapping — flag that
          so the admin knows the two steps are connected. */}
      <div className="mb-4">
        <SettingsInfoBanner>
          Each API call maps its own response fields on its Attribute mapping tab. Identity
          classification sits under Accounts Fetch.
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
