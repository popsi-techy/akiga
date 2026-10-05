'use client';

import * as React from 'react';
import { Button, SettingsRow, SettingsStack, Tooltip } from '@ds/components';
import { RestAttributeMappingDrawer } from './RestAttributeMappingDrawer';
import { IdentityClassificationCardV2 } from './IdentityClassificationCardV2';
import {
  EVENT_KINDS,
  listConnectionEvents,
  type ConnectionEvent,
  type EventKind,
} from '@/data/connection-events';

/**
 * Advanced attribute mapping for a REST/API connector.
 *
 * Identity classification, then the same event catalog as Connection
 * configuration — every inbound/outbound event type, shown whether or not a call
 * is configured inside it. Each row reports how many API calls that event has to
 * map, and opens a drawer of just those calls. HTTP requests stay on Connection
 * configuration; this surface only maps their fields.
 */
export function AdvancedAttributeMappingPanel({
  applicationId,
  applicationName,
  onChanged,
}: {
  applicationId: string;
  applicationName: string;
  onChanged?: () => void;
}) {
  const [rows, setRows] = React.useState<ConnectionEvent[]>([]);
  const [mappingKind, setMappingKind] = React.useState<EventKind | null>(null);

  const refresh = React.useCallback(
    () => setRows(listConnectionEvents(applicationId)),
    [applicationId],
  );
  React.useEffect(() => refresh(), [refresh]);

  const eventsFor = (kind: EventKind) => rows.filter((r) => r.kind === kind);

  const inbound = EVENT_KINDS.filter((k) => k.direction === 'inbound');
  const outbound = EVENT_KINDS.filter((k) => k.direction === 'outbound');

  const slotRow = (slot: { value: EventKind; label: string; description?: string }) => {
    const events = eventsFor(slot.value);
    const n = events.length;
    const configured = events.some((e) => e.attributes.length > 0);
    // No status chip — the button says it: Edit once attributes are mapped, Configure
    // while none are. With no API call there is nothing to map, so the button waits
    // and its tooltip says why.
    const button = (
      <Button
        variant="secondary"
        size="xs"
        disabled={n === 0}
        aria-label={`${configured ? 'Edit' : 'Configure'} attribute mapping for ${slot.label}`}
        onClick={() => setMappingKind(slot.value)}
      >
        {configured ? 'Edit' : 'Configure'}
      </Button>
    );
    return (
      <SettingsRow
        key={slot.value}
        surface="subtle"
        title={slot.label}
        description={slot.description}
      >
        {n === 0 ? (
          <Tooltip title="Add an API call in Manage connections first.">
            <span className="inline-flex">{button}</span>
          </Tooltip>
        ) : (
          button
        )}
      </SettingsRow>
    );
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">
        <section className="mb-8">
          <h2 className="text-h5 text-text-primary">Identity classification</h2>
          <div className="mt-4">
            <IdentityClassificationCardV2 applicationId={applicationId} onSaved={onChanged} />
          </div>
        </section>

        <div className="mb-3 flex shrink-0 flex-wrap items-center gap-3">
          <h2 className="text-h5 text-text-primary">Attribute mapping</h2>
        </div>

        <h3 className="mb-2 text-overline text-text-tertiary">Inbound</h3>
        <SettingsStack>{inbound.map(slotRow)}</SettingsStack>
        <h3 className="mb-2 mt-5 text-overline text-text-tertiary">Outbound</h3>
        <SettingsStack>{outbound.map(slotRow)}</SettingsStack>
      </div>

      <RestAttributeMappingDrawer
        open={mappingKind !== null}
        kind={mappingKind}
        apiCalls={mappingKind ? eventsFor(mappingKind) : []}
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
