'use client';

import * as React from 'react';
import { Button, SettingsInfoBanner, SettingsRow, SettingsStack, StatusChip, Switch, Tooltip, useToast } from '@ds/components';
import { ConnectionEventDrawer } from './ConnectionEventDrawer';
import { EventAttributeMappingDrawer } from './EventAttributeMappingDrawer';
import { IdentityClassificationCardV2 } from './IdentityClassificationCardV2';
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
 * SCIM/UMAPI types show three unlabeled slots — User import, Group Import,
 * Group membership — with identity classification above them. Those types have
 * no Advanced rail item and no Manage connections hop; mapping is the only
 * setup they have.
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
  const [mappingKind, setMappingKind] = React.useState<EventKind | null>(null);
  const [scimProvisioned, setScimProvisioned] = React.useState(false);
  // Pending run/pause toggles, saved together — REST only (SCIM runs/pauses on its
  // own Manage connections section).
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
    return (
      <SettingsRow
        key={slot.value}
        surface="subtle"
        title={slot.label}
        description={slot.description}
      >
        {scimProvisioned ? (
          <>
            <StatusChip
              intent={configured ? 'success' : 'warning'}
              dot={false}
              label={`${mapped} ${mapped === 1 ? 'attribute' : 'attributes'} mapped`}
            />
            <Button
              variant="secondary"
              size="xs"
              aria-label={`${configured ? 'Edit' : 'Map'} attributes for ${slot.label}`}
              onClick={() => setMappingKind(slot.value)}
            >
              {configured ? 'Edit attributes' : 'Map attributes'}
            </Button>
          </>
        ) : (
          <>
            <StatusChip
              intent={events.length > 0 ? 'success' : 'warning'}
              dot={false}
              label={
                events.length === 0
                  ? 'Not configured'
                  : `${events.length} ${events.length === 1 ? 'call' : 'calls'}`
              }
            />
            <Button
              variant="secondary"
              size="xs"
              aria-label={`Configure ${slot.label}`}
              aria-expanded={open}
              onClick={() => setDrawerKind(open ? null : slot.value)}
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
              Configure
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
      {!scimProvisioned && (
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
      )}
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
          The inbound API calls you configure here are what attribute mapping reads from. After adding a
          call, open Advanced → Attribute mapping to switch to it and map its response fields to IGA
          attributes.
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
      {scimProvisioned ? (
        <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">
          <section className="mb-8">
            <h2 className="text-h5 text-text-primary">Identity classification</h2>
            <div className="mt-4">
              <IdentityClassificationCardV2 applicationId={applicationId} onSaved={onChanged} />
            </div>
          </section>
          {eventsToolbar}
          {eventsStacks}
        </div>
      ) : (
        <>
          {eventsToolbar}
          <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">{eventsStacks}</div>
        </>
      )}

      <ConnectionEventDrawer
        open={drawerKind !== null}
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
