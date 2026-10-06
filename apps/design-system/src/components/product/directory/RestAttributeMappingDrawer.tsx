'use client';

import * as React from 'react';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { Button, Drawer, Input, NavList, useToast } from '@ds/components';
import {
  eventKindMeta,
  mappingComplete,
  saveConnectionEvent,
  type AttributeMapping,
  type ConnectionEvent,
  type EventKind,
} from '@/data/connection-events';
import { AttributeMappingEditor, blankMappingRow } from './AttributeMappingEditor';

/**
 * Attribute mapping for one event of a REST/API connector.
 *
 * Opened per event kind, it mirrors the Connection configuration drawer: a left
 * rail of that event's API calls, and the mapping table for whichever call is
 * selected. A REST event can have several calls, each returning its own shape, so
 * the admin switches calls and maps each one's fields; Save writes them all.
 *
 * The calls themselves are defined on Connection configuration — this surface only
 * maps their fields, never edits the HTTP request.
 */
export function RestAttributeMappingDrawer({
  open,
  kind,
  apiCalls,
  applicationName,
  onClose,
  onChanged,
}: {
  open: boolean;
  kind: EventKind | null;
  /** The event's configured API calls, from Connection configuration. */
  apiCalls: ConnectionEvent[];
  applicationName: string;
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  // Kept across close so the title does not flash blank on the way out.
  const kindRef = React.useRef<EventKind | null>(null);
  if (kind) kindRef.current = kind;
  const displayKind = kind ?? kindRef.current;
  const kindLabel = displayKind ? eventKindMeta(displayKind).label : 'Event';

  // One working copy of attributes per call id, so switching calls never loses edits.
  const [draft, setDraft] = React.useState<Record<string, AttributeMapping[]>>({});
  const [selectedId, setSelectedId] = React.useState<string>('');
  const [touched, setTouched] = React.useState(false);
  const [query, setQuery] = React.useState('');
  const openedFor = React.useRef<EventKind | null>(null);

  React.useEffect(() => {
    if (!open || !kind) {
      if (!open) openedFor.current = null;
      return;
    }
    // Only load when this kind's drawer opens — a save refresh must not wipe edits.
    if (openedFor.current === kind) return;
    openedFor.current = kind;
    const next: Record<string, AttributeMapping[]> = {};
    for (const c of apiCalls) {
      next[c.id] = c.attributes.length > 0 ? c.attributes.map((a) => ({ ...a })) : [blankMappingRow(0)];
    }
    setDraft(next);
    setSelectedId(apiCalls[0]?.id ?? '');
    setTouched(false);
    setQuery('');
  }, [open, kind, apiCalls]);

  const q = query.trim().toLowerCase();
  const visibleCalls = apiCalls.filter((c) => !q || (c.name || '').toLowerCase().includes(q));

  const selectedCall = apiCalls.find((c) => c.id === selectedId) ?? null;
  const rows = draft[selectedId] ?? [];
  const setRows = (nextRows: AttributeMapping[]) =>
    setDraft((d) => ({ ...d, [selectedId]: nextRows }));

  const startedOf = (rs: AttributeMapping[]) =>
    rs.filter((r) => r.applicationField.trim() !== '' || r.igaAttribute !== '' || r.expression.trim() !== '');

  const save = () => {
    setTouched(true);
    const incomplete = apiCalls.some((c) => startedOf(draft[c.id] ?? []).some((r) => !mappingComplete(r)));
    if (incomplete) {
      toast.error('Some attribute mappings are still incomplete.');
      return;
    }
    let total = 0;
    for (const c of apiCalls) {
      const started = startedOf(draft[c.id] ?? []);
      total += started.length;
      saveConnectionEvent({ ...c, attributes: started });
    }
    toast.success(
      total === 0
        ? 'Mapping cleared.'
        : `${total} ${total === 1 ? 'attribute' : 'attributes'} mapped across ${apiCalls.length} API ${apiCalls.length === 1 ? 'call' : 'calls'}.`,
    );
    onChanged();
    onClose();
  };

  return (
    <Drawer
      open={open}
      onClose={onClose}
      icon={<TuneOutlined sx={{ fontSize: 22 }} />}
      title={`${kindLabel} attribute mapping`}
      subtitle={`Switch API calls and map ${applicationName}'s fields for each ${kindLabel} call.`}
      width={1040}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={apiCalls.length === 0}>
            Save mapping
          </Button>
        </>
      }
      disablePadding
    >
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {/* Left rail: this event's API calls — the same switcher shape Connection
            configuration uses, scoped to one event kind. */}
        <aside className="flex h-full w-[288px] shrink-0 flex-col self-stretch border-r border-border bg-surface">
          <div className="shrink-0 border-b border-border px-3 py-3">
            <div className="flex items-center justify-between gap-3">
              <h3 className="min-w-0 truncate text-body-sm-strong text-text-primary">API calls</h3>
              <span className="shrink-0 tabular-nums text-caption text-text-secondary">{apiCalls.length}</span>
            </div>
            {apiCalls.length > 0 && (
              <div className="mt-2">
                <Input
                  size="sm"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search by name e.g. Nightly user import"
                  aria-label="Search API calls"
                  startAdornment={<SearchOutlined sx={{ fontSize: 18 }} className="text-icon-subtle" />}
                />
              </div>
            )}
          </div>
          <div className="ds-scroll min-h-0 flex-1 overflow-y-auto p-3">
            {apiCalls.length === 0 ? (
              <p className="px-2 py-3 text-caption text-text-secondary">
                No API calls for this event yet. Add them in Connection configuration.
              </p>
            ) : visibleCalls.length > 0 ? (
              <NavList
                ariaLabel={`${kindLabel} API calls`}
                value={selectedId}
                onChange={setSelectedId}
                items={visibleCalls.map((c) => ({
                  id: c.id,
                  label: c.name.trim() || 'API call',
                  count: startedOf(draft[c.id] ?? []).length,
                }))}
              />
            ) : (
              <p className="px-2 py-3 text-caption text-text-secondary">No API calls match “{query}”.</p>
            )}
          </div>
        </aside>

        {/* Right: the selected call's field mapping. */}
        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
          {selectedCall ? (
            <div className="flex min-h-0 flex-1 flex-col px-6 pb-5 pt-4">
              <div className="mb-3 shrink-0">
                <h3 className="truncate text-body-sm-strong text-text-primary">
                  {selectedCall.name.trim() || 'API call'}
                </h3>
                <p className="truncate text-caption text-text-secondary">
                  {selectedCall.method}
                  {selectedCall.url ? ` · ${selectedCall.url}` : ''}
                </p>
              </div>
              <AttributeMappingEditor
                rows={rows}
                onChange={setRows}
                applicationName={applicationName}
                touched={touched}
                fillHeight
              />
            </div>
          ) : (
            <div className="grid min-h-0 flex-1 place-items-center px-6 text-center">
              <div className="max-w-sm">
                <p className="text-body-sm-strong text-text-primary">No API calls to map</p>
                <p className="mt-1 text-body-sm text-text-secondary">
                  Add the API calls for {kindLabel} on Connection configuration, then map their fields
                  here.
                </p>
              </div>
            </div>
          )}
        </div>
      </div>
    </Drawer>
  );
}
