'use client';

import * as React from 'react';
import SettingsEthernet from '@mui/icons-material/SettingsEthernet';
import ChevronRight from '@mui/icons-material/ChevronRight';
import ChevronLeft from '@mui/icons-material/ChevronLeft';
import SendOutlined from '@mui/icons-material/SendOutlined';
import ReplyOutlined from '@mui/icons-material/ReplyOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import SettingsEthernetOutlined from '@mui/icons-material/SettingsEthernetOutlined';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import PendingOutlined from '@mui/icons-material/PendingOutlined';
import EditOutlined from '@mui/icons-material/EditOutlined';
import ErrorOutline from '@mui/icons-material/ErrorOutline';
import AddOutlined from '@mui/icons-material/AddOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import LockOutlined from '@mui/icons-material/LockOutlined';
import PlayArrowOutlined from '@mui/icons-material/PlayArrowOutlined';
import Refresh from '@mui/icons-material/Refresh';
import { Avatar, Button, Card, CopyButton, Dialog, Drawer, EmptyState, FormSection, InfoRow, InfoRowGroup, Input, Menu, Select, StatusChip, Switch, Tooltip, useToast, JsonView } from '@ds/components';
import {
  BODY_TYPES,
  HTTP_METHODS,
  deleteConnectionEvent,
  emptyEvent,
  eventKindMeta,
  listConnectionEvents,
  mappingComplete,
  saveApiCall,
  saveAttributeMapping,
  saveConnectionEvent,
  sourceForIgaAttribute,
  type AttributeMapping,
  type ConnectionEvent,
  type EventKind,
  type HttpMethod,
  suggestedAppFields,
} from '@/data/connection-events';
import { formatDateTime } from '@/lib/datetime';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import { METHOD_LABEL, type AppAuthorization } from '@/data/provisioning-auth';
import type { MappingSuggestion, SuggestionContext } from '@/data/mapping-suggestions';
import { AttributeMappingEditor, blankMappingRow } from './AttributeMappingEditor';

type Draft = Omit<ConnectionEvent, 'updatedAt'> & { id: string };

export type ConnectionEventSection = 'request' | 'response' | 'advanced' | 'mapping';
type Section = ConnectionEventSection;
type CallStep = Exclude<Section, 'mapping'>;

/** What the backend's API call save covers: everything but the mapping and the on/off switch. */
const callSnapshot = (d: Draft | undefined) => {
  if (!d) return '';
  const { attributes: _a, enabled: _e, updatedAt: _u, ...call } = d as Draft & { updatedAt?: string };
  return JSON.stringify(call);
};

/** What the mapping save covers. Row ids are local, so they do not count as a change. */
const mappingSnapshot = (d: Draft | undefined) =>
  JSON.stringify(startedRows(d?.attributes ?? []).map(({ id: _id, ...r }) => r));

/** A mapping row someone has started — a blank row is the editor's placeholder, not data. */
const startedRows = (rows: AttributeMapping[]) =>
  rows.filter((r) => r.applicationField.trim() !== '' || r.igaAttribute !== '' || r.expression.trim() !== '');

const isDraftId = (id: string) => id.startsWith('__new__');
const makeDraftId = () => `__new__-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;

type StageIntent = 'success' | 'warning' | 'neutral' | 'info';
type StageStatus = { intent: StageIntent; label: string };

/** The API call half of a card: is the request + response described? */
function callStageOf(row: Draft): StageStatus {
  if (isDraftId(row.id)) return { intent: 'warning', label: 'Draft' };
  const requestOk = row.name.trim() !== '' && row.authorizationId !== null && row.url.trim() !== '';
  const responseOk = row.successStatusCode.trim() !== '' && row.successMessageKey.trim() !== '';
  return requestOk && responseOk ? { intent: 'success', label: 'Configured' } : { intent: 'warning', label: 'Incomplete' };
}

/** The mapping half: nothing mapped yet, partly mapped, or every started row complete. */
function mappingStageOf(row: Draft): StageStatus {
  if (isDraftId(row.id)) return { intent: 'warning', label: 'Pending' };
  const started = startedRows(row.attributes ?? []);
  if (started.length === 0) return { intent: 'warning', label: 'Pending' };
  return started.every((r) => mappingComplete(r))
    ? { intent: 'success', label: 'Configured' }
    : { intent: 'warning', label: 'Incomplete' };
}

/**
 * The whole call, on its card: Excluded when left out of sync, Draft until first saved,
 * Configured when both halves are, otherwise Incomplete.
 */
function overallStageOf(row: Draft): StageStatus {
  if (isDraftId(row.id)) return { intent: 'warning', label: 'Draft' };
  if (!row.enabled) return { intent: 'neutral', label: 'Excluded' };
  const call = callStageOf(row);
  const map = mappingStageOf(row);
  if (call.label === 'Configured' && map.label === 'Configured') return { intent: 'success', label: 'Configured' };
  // The request is done and only the mapping is left: the same "Pending" the mapping shows,
  // so the card and the header never disagree about one call.
  if (call.label === 'Configured' && map.label === 'Pending') return map;
  return { intent: 'warning', label: 'Incomplete' };
}

/**
 * A half's status as an icon on the card (the header carries the full chip). Coloured with
 * the status *fill* — the saturated step meant for marks, which holds 3:1 on white where the
 * light `mark` yellow would not.
 */
function StageStatusIcon({ status }: { status: StageStatus }) {
  const glyph =
    status.label === 'Configured' ? (
      <CheckCircleOutline sx={{ fontSize: 18 }} />
    ) : status.label === 'Pending' ? (
      <PendingOutlined sx={{ fontSize: 18 }} />
    ) : status.label === 'Draft' ? (
      <EditOutlined sx={{ fontSize: 18 }} />
    ) : (
      <ErrorOutline sx={{ fontSize: 18 }} />
    );
  return (
    <Tooltip title={status.label}>
      <span
        role="img"
        aria-label={status.label}
        className="grid shrink-0 place-items-center"
        style={{ color: `var(--ds-color-status-${status.intent}-fill)` }}
      >
        {glyph}
      </span>
    </Tooltip>
  );
}

interface TestOutcome {
  ok: boolean;
  title: string;
  detail: string;
}

/**
 * One event type — every call of that kind, then the one you are describing.
 *
 * The left rail stores the API calls. The right side describes the selected one:
 * the request, how to read the answer, how it behaves across a sync, and how its fields
 * map to IGA attributes. Identity classification is a sub-row under Accounts Fetch on the
 * Manage connections page, not a tab here.
 */
export function ConnectionEventDrawer({
  open,
  kind,
  events,
  applicationId,
  applicationName,
  authorizations,
  onClose,
  onChanged,
  startSection = 'request',
}: {
  open: boolean;
  kind: EventKind | null;
  /** The tab the drawer opens on — `mapping` when opened from Map attributes. */
  startSection?: Section;
  events: ConnectionEvent[];
  applicationId: string;
  applicationName?: string;
  authorizations: AppAuthorization[];
  onClose: () => void;
  onChanged: () => void;
}) {
  const toast = useToast();
  const [rows, setRows] = React.useState<Draft[]>([]);
  const [selectedId, setSelectedId] = React.useState<string | null>(null);
  const [section, setSection] = React.useState<Section>('request');
  const [touchedSteps, setTouchedSteps] = React.useState<Set<Section>>(new Set());
  const [testing, setTesting] = React.useState(false);
  const [test, setTest] = React.useState<TestOutcome | null>(null);
  /** Hidden from its header; the next Test call brings it back. */
  const [responseHidden, setResponseHidden] = React.useState(false);
  const responseShown = !responseHidden;
  /** Tested once, then hidden: it folds to a rail, like the attribute mapping suggestions, rather than vanishing. */
  const responseFolded = responseHidden;
  const [removing, setRemoving] = React.useState<Draft | null>(null);
  /** The last saved copy of each call — what "unsaved changes" is measured against. */
  const [baselines, setBaselines] = React.useState<Record<string, Draft>>({});
  /** The name a draft was created with — what it is called until its first save. */
  const draftNames = React.useRef<Record<string, string>>({});
  /**
   * The name shown outside the form (rail row, bar heading) is the saved one. Typing in
   * the name field changes nothing else on screen until Save API call.
   */
  /** Statuses, like the name, describe what is saved — they change on Save, not while typing. */
  const savedRow = (row: Draft) => baselines[row.id] ?? row;
  const shownName = (row: Draft) =>
    (baselines[row.id]?.name ?? draftNames.current[row.id] ?? '').trim() || 'New API call';
  const [confirmClose, setConfirmClose] = React.useState(false);
  const [highlight, setHighlight] = React.useState<string[]>([]);
  const lastCallStep = React.useRef<CallStep>('request');
  const formRef = React.useRef<HTMLDivElement>(null);
  // The call form is one scroll; asking for a section (Save finding a gap) scrolls to it.
  React.useEffect(() => {
    if (section === 'mapping') return;
    const el = document.getElementById(`call-section-${section}`);
    if (el && formRef.current) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, [section]);
  const highlightTimer = React.useRef<number>();
  const testTimer = React.useRef<number>();
  const kindRef = React.useRef<EventKind | null>(null);
  const displayKindRef = React.useRef<EventKind | null>(null);

  if (kind) displayKindRef.current = kind;

  const displayKind = kind ?? displayKindRef.current;
  const meta = displayKind ? eventKindMeta(displayKind) : null;
  const selected = rows.find((r) => r.id === selectedId) ?? null;
  const draft: Draft = selected ?? { ...emptyEvent(applicationId), id: '' };
  const hasDraft = selected !== null;

  const focusRow = (id: string | null, at: Section = 'request') => {
    setSelectedId(id);
    setSection(at);
    lastCallStep.current = 'request';
    setTouchedSteps(new Set());
    setTest(null);
  };

  const markTouched = (...steps: Section[]) =>
    setTouchedSteps((s) => new Set([...Array.from(s), ...steps]));

  React.useEffect(() => {
    if (!open || !kind) return;
    const opened = kindRef.current !== kind;
    kindRef.current = kind;
    if (!opened) return;
    const next = events.map((e) => ({ ...e }));
    setRows(next);
    setBaselines(Object.fromEntries(next.map((e) => [e.id, { ...e }])));
    focusRow(next[0]?.id ?? null, startSection);
    // Only reset when this type's drawer opens — a save refresh must not wipe drafts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, kind]);

  React.useEffect(() => {
    if (!open) kindRef.current = null;
  }, [open]);

  React.useEffect(
    () => () => {
      window.clearTimeout(testTimer.current);
      window.clearTimeout(highlightTimer.current);
    },
    [],
  );

  React.useEffect(() => {
    if (section !== 'mapping') lastCallStep.current = section;
  }, [section]);

  const set = <K extends keyof Draft>(key: K, value: Draft[K]) =>
    setRows((rs) => rs.map((r) => (r.id === selectedId ? { ...r, [key]: value } : r)));

  // A result describes one particular request. Change the request and it is no
  // longer a result, it is a leftover.
  const setRequest = <K extends keyof Draft>(key: K, value: Draft[K]) => {
    setTest(null);
    set(key, value);
  };

  const required = (value: string, step: Section) =>
    touchedSteps.has(step) && !value.trim() ? 'Required.' : undefined;

  const requestDone = draft.name.trim() !== '' && draft.authorizationId !== null && draft.url.trim() !== '';
  const callReady = draft.url.trim() !== '';
  const responseDone = draft.successStatusCode.trim() !== '' && draft.successMessageKey.trim() !== '';

  const mapped = startedRows(draft.attributes ?? []);
  const mappingDone = mapped.length > 0 && mapped.every((r) => mappingComplete(r));
  const mappingRows = (draft.attributes ?? []).length > 0 ? draft.attributes : [blankMappingRow(0)];

  const isNew = hasDraft && isDraftId(draft.id);
  const callDirty = (row: Draft) => isDraftId(row.id) || callSnapshot(row) !== callSnapshot(baselines[row.id]);
  const mappingDirty = (row: Draft) =>
    !isDraftId(row.id) && mappingSnapshot(row) !== mappingSnapshot(baselines[row.id]);
  const anyDirty = rows.some((r) => callDirty(r) || mappingDirty(r));
  const stage = section === 'mapping' ? 2 : 1;

  /** The backend's first call: the request, response and advanced settings.  
   *  `thenMap` (Save and map attributes) carries straight on to the mapping. */
  const saveCall = (thenMap = false) => {
    if (!hasDraft || !kind) return;
    markTouched('request', 'response');
    const gap: CallStep | null = !requestDone ? 'request' : !responseDone ? 'response' : null;
    if (gap) {
      setSection(gap);
      toast.error('Some required fields are still empty.');
      return;
    }
    const wasDraft = isDraftId(draft.id);
    const { attributes, ...call } = draft;
    const record = saveApiCall({
      ...call,
      id: wasDraft ? undefined : draft.id,
      kind,
      name: draft.name.trim(),
      url: draft.url.trim(),
    });
    // Mapping edits not yet saved stay in the form; they go with their own save.
    setRows((rs) => rs.map((r) => (r.id === selectedId ? { ...record, attributes: wasDraft ? record.attributes : attributes } : r)));
    setBaselines((b) => ({ ...b, [record.id]: { ...record } }));
    setSelectedId(record.id);
    onChanged();
    if (thenMap) {
      setSection('mapping');
      toast.success('API call configuration saved. Now map its attributes.');
      return;
    }
    toast.success(wasDraft ? 'API call configuration saved.' : 'API call configuration updated.');
  };

  /** The backend's second call: the mapping of a call that already exists. */
  const saveMapping = () => {
    if (!hasDraft || isNew) return;
    markTouched('mapping');
    if (mapped.some((r) => !mappingComplete(r))) {
      toast.error('Some attribute mappings are still incomplete.');
      return;
    }
    const record = saveAttributeMapping(draft.id, mapped);
    if (!record) return;
    setRows((rs) => rs.map((r) => (r.id === selectedId ? { ...r, attributes: record.attributes } : r)));
    setBaselines((b) => ({ ...b, [record.id]: { ...(b[record.id] ?? record), attributes: record.attributes } }));
    toast.success('Attribute mapping saved.');
    onChanged();
  };

  /** Save stays visible but reads disabled until every required field has a value. */
  const saveBlocked = !(requestDone && responseDone);
  /**
   * Save attribute mapping, the same way: disabled — with the reason on hover — while there is nothing
   * to save. An incomplete row still lets it be pressed, so the press can point at the row.
   */
  const mappingBlocked = !hasDraft
    ? null
    : mapped.length === 0
      ? 'Map at least one attribute first.'
      : !mappingDirty(draft)
        ? 'No changes to save.'
        : null;

  /** Delete from a card's menu: a draft is simply dropped, a saved call asks first. */
  const removeRow = (row: Draft) => {
    if (isDraftId(row.id)) {
      dropRow(row.id);
      toast.info('Draft discarded.');
      return;
    }
    setRemoving(row);
  };

  const requestClose = () => {
    if (anyDirty) setConfirmClose(true);
    else onClose();
  };

  const applySuggestions = (list: MappingSuggestion[]) => {
    const have = new Set(mapped.map((r) => r.igaAttribute));
    const fresh: AttributeMapping[] = list
      .filter((s) => !have.has(s.igaAttribute))
      .map((s) => ({
        id: `m-${s.id}`,
        attributeType: 'predefined',
        source: sourceForIgaAttribute(s.igaAttribute),
        igaAttribute: s.igaAttribute,
        applicationField: s.applicationField,
        expression: '',
      }));
    if (fresh.length === 0) return;
    set('attributes', [...mapped, ...fresh]);
    setHighlight(fresh.map((r) => r.id));
    window.clearTimeout(highlightTimer.current);
    highlightTimer.current = window.setTimeout(() => setHighlight([]), 1600);
    toast.success(fresh.length === 1 ? `${list[0].igaLabel} mapped.` : `${fresh.length} attributes mapped.`);
  };

  const addEvent = () => {
    if (!kind) return;
    const taken = new Set(rows.map((e) => e.name));
    const base = eventKindMeta(kind).label;
    /*
      Numbered from the first one: "Accounts Fetch 1", then 2, then 3.

      The first call used to take the bare kind label and only the second got a suffix,
      which made the first one look like the event itself rather than one call of it — and
      it is the common case that an event has several. Starting at 1 says a number is
      coming, and the two names differ by something you can see rather than by one having
      a number and the other not.

      Annotated, because `base` is one of the literal event-kind labels and inference
      would otherwise pin `name` to that union.
    */
    let n = 1;
    let name: string = `${base} ${n}`;
    while (taken.has(name)) {
      n += 1;
      name = `${base} ${n}`;
    }
    const next: Draft = { ...emptyEvent(applicationId, kind), id: makeDraftId(), name };
    draftNames.current[next.id] = name;
    setRows((rs) => [next, ...rs]);
    focusRow(next.id);
  };

  /**
   * Run/pause one API call from the rail. A saved call is switched on its stored copy right
   * away (unsaved edits in the form are left alone); a draft only changes in the form and is
   * saved with it.
   */
  const toggleRow = (row: Draft, on: boolean) => {
    setRows((rs) => rs.map((r) => (r.id === row.id ? { ...r, enabled: on } : r)));
    if (isDraftId(row.id)) return;
    const stored = events.find((e) => e.id === row.id);
    if (!stored) return;
    saveConnectionEvent({ ...stored, enabled: on });
    toast.success(`${row.name.trim() || 'API call'} ${on ? 'included in' : 'excluded from'} sync.`);
    onChanged();
  };

  const dropRow = (id: string) => {
    const leftover = rows.filter((r) => r.id !== id);
    setRows(leftover);
    if (selectedId === id) focusRow(leftover[0]?.id ?? null);
  };

  /** A card's stage button: switch to that call if needed, then to that stage. */
  const openStage = (id: string, to: 'call' | 'mapping') => {
    if (id !== selectedId) {
      focusRow(id, to === 'mapping' ? 'mapping' : 'request');
      return;
    }
    setSection(to === 'mapping' ? 'mapping' : lastCallStep.current);
  };

  const selectEvent = (id: string) => {
    if (id === selectedId) return;
    focusRow(id, section === 'mapping' && !isDraftId(id) ? 'mapping' : 'request');
  };

  const confirmRemove = () => {
    if (!removing) return;
    if (!isDraftId(removing.id)) {
      deleteConnectionEvent(removing.id);
      onChanged();
      toast.success('API call deleted.');
    } else {
      toast.info('Draft discarded.');
    }
    dropRow(removing.id);
    setRemoving(null);
  };

  const testBlocked = !callReady
    ? 'Add an endpoint to test the connection.'
    : draft.authorizationId === null
      ? 'Pick an authorization to test the connection.'
      : null;

  const performTest = () =>
    new Promise<TestOutcome>((resolve) => {
      setTesting(true);
      setTest(null);
      setResponseHidden(false);
      window.clearTimeout(testTimer.current);
      testTimer.current = window.setTimeout(() => {
        const auth = authorizations.find((a) => a.id === draft.authorizationId);
        const outcome: TestOutcome = auth?.authorized
          ? {
              ok: true,
              title: `${draft.successStatusCode.trim() || '200'} · answered in 412 ms`,
              detail: `${draft.method} ${draft.url.trim()} accepted the request.`,
            }
          : {
              ok: false,
              title: '401 · Not Authorized',
              detail: `${
                auth ? METHOD_LABEL[auth.method] : 'The chosen authorization'
              } is not connected. Connect it under Authorization, then test again.`,
            };
        setTest(outcome);
        setTesting(false);
        resolve(outcome);
      }, 1200);
    });

  /** Suggestions read the test response — running the test first when there is none. */
  const prepareSuggestions = async (): Promise<SuggestionContext> => {
    if (!test && testBlocked) throw new Error(testBlocked);
    const outcome = test ?? (await performTest());
    if (!outcome.ok) throw new Error(outcome.detail);
    return { records: SAMPLE_RECORDS, recordsKey: recordsKeyOf(draft), exclude: [] };
  };

  const authOptions = authorizations.map((a) => ({
    value: a.id,
    label: `${a.name} (${METHOD_LABEL[a.method]})${a.authorized ? '' : ' — not authorized'}`,
  }));

  const [railQuery, setRailQuery] = React.useState('');
  const railQ = railQuery.trim().toLowerCase();
  const shownRows = railQ
    ? rows.filter((r) => shownName(r).toLowerCase().includes(railQ))
    : rows;

  const noBody = draft.method === 'GET';
  const target = applicationName ?? 'the application';

  return (
    <Drawer
      open={open}
      onClose={requestClose}
      icon={<SettingsEthernet sx={{ fontSize: 22 }} />}
      /*
        The heading names what this panel holds, not what the card outside it was called.

        It read "Accounts Fetch", which is the label on the card that opened the drawer, the
        heading of the rail's first row and the value in the Event name field two inches
        below — the one word on screen that was already said three times, and the only one
        that never said what you were now looking at. "Accounts Fetch API calls" is the
        rail's own noun: this panel is that event's API calls, and the tabs describe one of
        them.

        The subtitle drops "Inbound." — the card sits under an Inbound heading, and the
        label says Fetch — for the thing neither of them says: which system is on the other
        end, and that reading the answer is part of the job.
      */
      title={`${meta?.label ?? 'Event'} API calls`}
      subtitle={`The requests IGA sends to ${target}, and how each response maps to IGA attributes.`}
      width={1240}
      disablePadding
    >
      <div className="flex min-h-0 flex-1 overflow-hidden">
        {rows.length > 0 && (
          <aside className="flex h-full w-[300px] shrink-0 flex-col self-stretch border-r border-border bg-subtle">
            <div className="shrink-0 border-b border-border bg-surface px-3 py-3">
              <h3 className="mb-2 min-w-0 truncate text-body-sm-strong text-text-primary">API calls ({rows.length})</h3>
              <div className="flex items-center gap-2">
                <div className="min-w-0 flex-1">
                  <Input
                    size="sm"
                    placeholder="Search API calls"
                    aria-label="Search API Calls"
                    value={railQuery}
                    onChange={(e) => setRailQuery(e.target.value)}
                    startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
                  />
                </div>
                <Button size="sm" variant="secondary" startIcon={<AddOutlined />} onClick={addEvent}>
                  Add
                </Button>
              </div>
            </div>
            <div className="ds-scroll min-h-0 flex-1 overflow-y-auto p-3">
              {/*
                One card per call. The call and its mapping are separate saves with separate
                states, so each gets its own button and status here — the card is the map of
                the call, and replaces the stepper that used to sit over the form.
              */}
              <ul aria-label={`${meta?.label ?? 'Event'} API calls`} className="space-y-3">
                {shownRows.map((row) => {
                  const label = shownName(row);
                  const active = row.id === selectedId;
                  const callStage = callStageOf(savedRow(row));
                  const mapStage = mappingStageOf(savedRow(row));
                  const overall = overallStageOf(savedRow(row));
                  const mapCount = startedRows(savedRow(row).attributes ?? []).length;
                  return (
                    <li
                      key={row.id}
                      className={[
                        'rounded-lg border bg-surface transition-colors',
                        active ? 'border-brand shadow-sm' : 'border-border hover:border-border-strong',
                      ].join(' ')}
                    >
                      <div className="flex items-center gap-2 py-3 pl-3 pr-1.5">
                        <Avatar name={label} size="s" />
                        <button
                          type="button"
                          onClick={() => selectEvent(row.id)}
                          aria-current={active || undefined}
                          className="flex h-7 min-w-0 items-center rounded-sm p-0 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                        >
                          {/* A long name truncates; the full name is on hover. */}
                          <span
                            className={`block max-w-full truncate text-body-sm-strong ${row.enabled ? 'text-text-primary' : 'text-text-secondary'}`}
                            title={label}
                          >
                            {label}
                          </span>
                        </button>
                        {/* The call as a whole, beside its name; each half's state is the icon on its row. */}
                        <StatusChip intent={overall.intent} label={overall.label} />
                        <span className="min-w-0 flex-1" aria-hidden />
                        <Menu
                          ariaLabel={`Actions for ${label}`}
                          items={[
                            {
                              label: 'Delete',
                              icon: <DeleteOutline sx={{ fontSize: 18 }} />,
                              danger: true,
                              onClick: () => removeRow(row),
                            },
                          ]}
                        />
                      </div>

                      <div className="space-y-1 border-t border-border-subtle p-2">
                        <StageButton
                          icon={<SettingsEthernetOutlined sx={{ fontSize: 18 }} />}
                          label="API Call Configuration"
                          status={callStage}
                          active={active && stage === 1}
                          onClick={() => openStage(row.id, 'call')}
                        />
                        <StageButton
                          icon={<AccountTreeOutlined sx={{ fontSize: 18 }} />}
                          label={mapCount > 0 ? `Attribute mapping (${mapCount})` : 'Attribute Mapping'}
                          status={mapStage}
                          active={active && stage === 2}
                          onClick={() => openStage(row.id, 'mapping')}
                        />
                      </div>
                      {/* Run/pause gets its own labelled row at the foot, so the header has room for the status. */}
                      <div className="flex items-center justify-between gap-3 border-t border-border-subtle py-2.5 pl-3 pr-1.5">
                        {/* A switch's label names what it controls; the switch itself shows on or off. */}
                        <span className="flex items-center gap-1 text-caption text-text-secondary">
                          Include in Sync
                          <Tooltip
                            title={`When on, IGA runs this API call every time ${meta?.label ?? 'this event'} syncs. Turn it off to skip the call without losing its configuration or attribute mapping; turn it back on to resume.`}
                          >
                            <span
                              tabIndex={0}
                              aria-label="About Include in Sync"
                              className="inline-grid cursor-help place-items-center rounded-full text-icon-subtle hover:text-icon focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                            >
                              <InfoOutlined sx={{ fontSize: 14 }} />
                            </span>
                          </Tooltip>
                        </span>
                        <Switch
                          checked={row.enabled}
                          onChange={(e) => toggleRow(row, e.target.checked)}
                          inputProps={{ 'aria-label': `${row.enabled ? 'Exclude' : 'Include'} ${label} ${row.enabled ? 'from' : 'in'} sync` }}
                        />
                      </div>
                    </li>
                  );
                })}
              </ul>
              {shownRows.length === 0 && (
                <p className="px-2 py-3 text-caption text-text-secondary">
                  No API call matches &ldquo;{railQuery.trim()}&rdquo;.
                </p>
              )}
            </div>
          </aside>
        )}
        <div className="flex h-full min-h-0 min-w-0 flex-1 flex-col">
          {/*
            The selected call, headed like a review item: its avatar, name and the part open
            below, with that part's status as a chip on the right. Actions sit in the footer.
          */}
          {hasDraft && (
            <div className="flex h-14 shrink-0 items-center justify-between gap-4 border-b border-border px-6">
              <div className="flex min-w-0 items-center gap-2">
                <Avatar name={shownName(draft)} size="s" />
                {/* One breadcrumb line: call › open part, then that part's status. */}
                <h3 className="min-w-0 truncate text-body-strong text-text-primary" title={shownName(draft)}>
                  {shownName(draft)}
                </h3>
                <ChevronRight sx={{ fontSize: 18 }} className="shrink-0 text-icon-subtle" aria-hidden />
                <span className="shrink-0 text-body-sm text-text-secondary">
                  {stage === 1 ? 'API Call Configuration' : 'Attribute Mapping'}
                </span>
                {(() => {
                  const st = stage === 1 ? callStageOf(savedRow(draft)) : mappingStageOf(savedRow(draft));
                  return <StatusChip intent={st.intent} label={st.label} />;
                })()}
              </div>
              {/* The call's own actions: run/pause and the menu, as on its card. */}
              <div className="flex shrink-0 items-center gap-1">
                <Tooltip title={draft.enabled ? 'Exclude from Sync' : 'Include in Sync'}>
                  <span className="inline-flex">
                    <Switch
                      checked={draft.enabled}
                      onChange={(e) => toggleRow(draft, e.target.checked)}
                      inputProps={{ 'aria-label': `${draft.enabled ? 'Exclude' : 'Include'} ${shownName(draft)} ${draft.enabled ? 'from' : 'in'} sync` }}
                    />
                  </span>
                </Tooltip>
                <Menu
                  ariaLabel={`Actions for ${shownName(draft)}`}
                  items={[
                    {
                      label: 'Delete',
                      icon: <DeleteOutline sx={{ fontSize: 18 }} />,
                      danger: true,
                      onClick: () => removeRow(draft),
                    },
                  ]}
                />
              </div>
            </div>
          )}

          {!hasDraft && (
            <div className="grid min-h-0 flex-1 place-items-center px-6">
              <div className="flex max-w-sm flex-col items-center text-center">
                <p className="text-body-sm-strong text-text-primary">No API Calls Yet</p>
                <p className="mt-1 text-body-sm text-text-secondary">
                  Add the API call IGA makes to {applicationName ?? 'this application'} for {meta?.label ?? 'this event'}.
                </p>
                <div className="mt-5">
                  <Button startIcon={<AddOutlined />} onClick={addEvent}>
                    Add API Call
                  </Button>
                </div>
              </div>
            </div>
          )}

      {/* The response stays in view on Request, Response and Advanced: the test result is
          what you check the request against and what the response keys are read from. */}
      {hasDraft && stage === 1 && (
        <div className="flex min-h-0 flex-1 overflow-hidden">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col">
          {/* One form: Request, Response and Advanced as headed sections in a single scroll,
              so the whole call is read and edited in one place. */}
          <div ref={formRef} className="ds-scroll min-h-0 flex-1 overflow-y-auto px-6 py-5">
            <div className="mb-6">
              <Input
                label="API Call Name"
                required
                hint="Yours to choose — it appears in sync history, so name it after what it does."
                placeholder="Enter a name e.g. Accounts Fetch"
                value={draft.name}
                onChange={(e) => set('name', e.target.value)}
                error={required(draft.name, 'request')}
              />
            </div>
            <FormSection id="call-section-request" title="Request" icon={<SendOutlined sx={{ fontSize: 18 }} />}>
              {authorizations.length === 0 ? (
                <div>
                  <p className="mb-1.5 text-body-sm-strong text-text-primary">Authorization</p>
                  <p className="rounded-lg border border-border bg-subtle px-4 py-3 text-body-sm text-text-secondary">
                    This application has no authorization yet. Add one under Authorization first — an event cannot call
                    anything it cannot sign in to.
                  </p>
                </div>
              ) : (
                <Select
                  label="Authorization"
                  required
                  hint="The stored credentials this call signs in with."
                  placeholder="Select authorization"
                  options={authOptions}
                  value={draft.authorizationId ?? ''}
                  onChange={(v) => setRequest('authorizationId', v)}
                  error={touchedSteps.has('request') && !draft.authorizationId ? 'Required.' : undefined}
                />
              )}

              <div>
                <label
                  className="mb-1.5 flex items-center gap-1.5 text-body-sm-strong text-text-primary"
                  htmlFor="event-url"
                >
                  <span>
                    Endpoint
                    <span aria-hidden className="text-danger"> *</span>
                  </span>
                  <Tooltip title="The method and full URL IGA calls. Relative paths are not resolved — give the whole address.">
                    <span
                      tabIndex={0}
                      aria-label="The method and full URL IGA calls. Relative paths are not resolved — give the whole address."
                      className="inline-flex shrink-0 text-icon-subtle"
                    >
                      <InfoOutlined sx={{ fontSize: 15 }} />
                    </span>
                  </Tooltip>
                </label>
                <div className="flex items-start gap-2">
                  <div className="w-[120px] shrink-0">
                    <Select
                      ariaLabel="HTTP method"
                      options={HTTP_METHODS.map((m) => ({ value: m, label: m }))}
                      value={draft.method}
                      onChange={(v) => setRequest('method', v as HttpMethod)}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <Input
                      id="event-url"
                      placeholder="Enter the endpoint URL e.g. https://api.acme.com/v1/users"
                      value={draft.url}
                      onChange={(e) => setRequest('url', e.target.value)}
                      error={required(draft.url, 'request')}
                      aria-label="Endpoint"
                      withCopy
                    />
                  </div>
                </div>
              </div>

              <Input
                label="Custom Headers"
                hint="JSON object. Authorization is added for you from the credentials above — do not repeat it here."
                multiline
                minRows={4}
                value={draft.headers}
                onChange={(e) => setRequest('headers', e.target.value)}
              />

              {/* A GET sends no body, so its fields only appear for methods that do. Any body
                  typed earlier is kept in the draft and comes back if the method changes again. */}
              {noBody ? null : (
                <>
                  <Select
                    label="Body Content Type"
                    options={BODY_TYPES.map((b) => ({ value: b, label: b }))}
                    value={draft.bodyContentType}
                    onChange={(v) => setRequest('bodyContentType', v)}
                  />

                  <Input
                    label="Body"
                    hint="Sent as-is. Use {{placeholders}} for values filled at run time."
                    placeholder="{}"
                    multiline
                    minRows={5}
                    value={draft.body}
                    onChange={(e) => setRequest('body', e.target.value)}
                  />
                </>
              )}
            </FormSection>
            <FormSection spaced id="call-section-response" title="Response" icon={<ReplyOutlined sx={{ fontSize: 18 }} />}>
              <Input
                label="Success Status Code"
                required
                hint="Anything else is treated as a failure and shows in sync history."
                value={draft.successStatusCode}
                onChange={(e) => set('successStatusCode', e.target.value)}
                error={required(draft.successStatusCode, 'response')}
              />
              <Input
                label="Success Message Key"
                required
                hint="Where to read the application's own wording for a success. Dotted paths are supported."
                placeholder="Enter a key e.g. message"
                value={draft.successMessageKey}
                onChange={(e) => set('successMessageKey', e.target.value)}
                error={required(draft.successMessageKey, 'response')}
              />
              <Input
                label="Error Message Key"
                hint="Where to read the reason for a failure, so sync history can quote the application instead of a status code."
                placeholder="Enter a key e.g. error.message"
                value={draft.errorMessageKey}
                onChange={(e) => set('errorMessageKey', e.target.value)}
              />
              <Input
                label="External Identifier"
                hint="The field that uniquely identifies a record in the response. IGA matches on it to avoid creating duplicates."
                placeholder="Enter a key e.g. id"
                value={draft.externalIdKey}
                onChange={(e) => set('externalIdKey', e.target.value)}
              />
              <Input
                label="Records Key"
                hint="The key holding the list of records in the response — often 'users', 'data' or 'Resources'."
                placeholder="Enter a key e.g. users"
                value={draft.usersKey}
                onChange={(e) => set('usersKey', e.target.value)}
              />
            </FormSection>
            <FormSection
              spaced
              id="call-section-advanced"
              title="Advanced Settings"
              hint="Optional. Defaults suit most applications."
              icon={<TuneOutlined sx={{ fontSize: 18 }} />}
            >
              <Input
                label="API Call Priority"
                hint="Lower runs first when several API calls run in the same sync."
                type="number"
                value={String(draft.priority)}
                onChange={(e) => set('priority', Number(e.target.value) || 1)}
              />

              <div className="space-y-3">
                <ToggleRow
                  label="Fetch Full Records"
                  hint="Call the single-record endpoint for each result. Slower, but needed when the list response is a summary."
                  checked={draft.fetchFullRecords}
                  onChange={(v) => set('fetchFullRecords', v)}
                />
                <ToggleRow
                  label="Enable Pagination"
                  hint="Follow the application's paging until it stops. Without it, IGA reads the first page only."
                  checked={draft.paginate}
                  onChange={(v) => set('paginate', v)}
                />
              </div>

              {/* Paging fields answer a question only pagination asks, so they are
                  disabled rather than hidden — a field that vanishes reads as a bug. */}
              <div className="space-y-5">
                <Input
                  label="First Page"
                  hint="The page number or cursor to start from."
                  value={draft.firstPage}
                  onChange={(e) => set('firstPage', e.target.value)}
                  disabled={!draft.paginate}
                />
                <Input
                  label="Next Page Key"
                  hint="The response key holding the pointer to the next page."
                  placeholder="Enter a key e.g. nextPageToken"
                  value={draft.nextPageKey}
                  onChange={(e) => set('nextPageKey', e.target.value)}
                  disabled={!draft.paginate}
                />
              </div>
            </FormSection>
          </div>
        </div>
          {/* The response sits beside the form from the start: Test call lives in it, and its result lands there. */}
          <div
            aria-hidden={!(responseShown || responseFolded) || undefined}
            className={`shrink-0 overflow-hidden transition-[width] duration-300 ease-out motion-reduce:transition-none ${
              responseShown ? 'w-[360px]' : responseFolded ? 'w-12' : 'w-0'
            }`}
          >
            {responseFolded ? (
              <aside className="flex h-full w-12 flex-col items-center gap-3 border-l border-border bg-subtle pt-4">
                <Tooltip title="Show Response">
                  <button
                    type="button"
                    onClick={() => setResponseHidden(false)}
                    aria-label="Show Response"
                    className="grid h-8 w-8 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
                  >
                    <ChevronLeft sx={{ fontSize: 18 }} />
                  </button>
                </Tooltip>
                <SettingsEthernet sx={{ fontSize: 18 }} className="text-icon" aria-hidden />
              </aside>
            ) : (
              <ResponsePreview
                draft={draft}
                test={test}
                testing={testing}
                testBlocked={testBlocked}
                onTest={() => void performTest()}
                onHide={() => setResponseHidden(true)}
              />
            )}
          </div>
        </div>
      )}

      {hasDraft && section === 'mapping' && isNew && (
        <div className="grid min-h-0 flex-1 place-items-center px-6">
          <EmptyState
            size="md"
            icon={<LockOutlined />}
            title="API Call Configuration Required"
            description="Attribute mapping reads the response of a saved call. Save the API call configuration, then map its attributes."
            action={<Button onClick={() => setSection(lastCallStep.current)}>Go to API Call Configuration</Button>}
          />
        </div>
      )}

      {hasDraft && section === 'mapping' && !isNew && (
        <div className="flex min-h-0 flex-1 overflow-hidden">
          <div className="flex min-h-0 min-w-0 flex-1 flex-col px-6 pb-5 pt-4">
            <AttributeMappingEditor
              rows={mappingRows}
              onChange={(rs) => set('attributes', rs)}
              applicationName={target}
              touched={touchedSteps.has('mapping')}
              fillHeight
              highlightIds={highlight}
              fieldSuggestions={suggestedAppFields(
                applicationId,
                kind ?? undefined,
                Object.entries(SAMPLE_RECORDS[0]).map(([field, v]) => ({ field, sample: String(v) })),
              )}
            />
          </div>
          {/* The attributes the saved call's test response returned, beside the mapping that reads
              them — read-only reference: copy a name into App Attribute. (Mapping suggestions are
              not offered yet.) The mapping step only opens on a saved call, so they are always there. */}
          <FetchedAttributes
            draft={draft}
            updatedAt={listConnectionEvents(applicationId).find((e) => e.id === draft.id)?.updatedAt}
          />
        </div>
      )}

          {/* The open part's actions, under the form they act on: try it on the left, save on the right. */}
          {hasDraft && !(stage === 2 && isNew) && (
            <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-border px-6 py-4">
              {/* Leave the drawer — asks first when there are unsaved changes, like the header ×. */}
              <Button variant="tertiary" onClick={requestClose}>
                Cancel
              </Button>
              {stage === 1 ? (
                <>
                  <Tooltip title={saveBlocked ? 'Fill in the required fields first.' : ''}>
                    {/* Save, or save and carry straight on to the mapping — the usual next step. */}
                    <span className="inline-flex gap-2">
                      <Button variant="secondary" disabled={saveBlocked} onClick={() => saveCall()}>
                        Save
                      </Button>
                      <Button disabled={saveBlocked} onClick={() => saveCall(true)}>
                        Save and Map Attributes
                      </Button>
                    </span>
                  </Tooltip>
                </>
              ) : (
                <Tooltip title={mappingBlocked ?? ''}>
                  <span className="inline-flex">
                    <Button disabled={mappingBlocked !== null} onClick={saveMapping}>
                      Save Attribute Mapping
                    </Button>
                  </span>
                </Tooltip>
              )}
            </footer>
          )}
        </div>
      </div>

      <Dialog
        open={removing !== null}
        onClose={() => setRemoving(null)}
        title="Delete this API call?"
        confirmLabel="Delete"
        tone="danger"
        onConfirm={confirmRemove}
      >
        {removing?.name} stops running immediately and its attribute mapping is deleted. The accounts and
        entitlements it already imported are kept.
      </Dialog>

      <Dialog
        open={confirmClose}
        onClose={() => setConfirmClose(false)}
        title="Discard unsaved changes?"
        confirmLabel="Discard"
        tone="danger"
        onConfirm={() => {
          setConfirmClose(false);
          onClose();
        }}
      >
        Changes you have not saved are lost.
      </Dialog>
    </Drawer>
  );
}

const SAMPLE_RECORDS = [
  {
    id: '00u1a2b3c4d5e6',
    externalId: 'ext-30281',
    userName: 'jane.doe@example.com',
    givenName: 'Jane',
    familyName: 'Doe',
    displayName: 'Jane Doe',
    email: 'jane.doe@example.com',
    title: 'Senior Product Manager',
    department: 'Engineering',
    active: true,
  },
  {
    id: '00u7f8g9h0i1j2',
    externalId: 'ext-44109',
    userName: 'lee.park@example.com',
    givenName: 'Lee',
    familyName: 'Park',
    displayName: 'Lee Park',
    email: 'lee.park@example.com',
    title: 'Identity Engineer',
    department: 'Security',
    active: true,
  },
] as const;

function setAtPath(obj: Record<string, unknown>, path: string, value: unknown) {
  const parts = path.split('.').map((p) => p.trim()).filter(Boolean);
  if (parts.length === 0) return obj;
  let cur: Record<string, unknown> = obj;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    const next = cur[key];
    if (!next || typeof next !== 'object' || Array.isArray(next)) cur[key] = {};
    cur = cur[key] as Record<string, unknown>;
  }
  cur[parts[parts.length - 1]] = value;
  return obj;
}

function getAtPath(obj: unknown, path: string): unknown {
  return path
    .split('.')
    .map((p) => p.trim())
    .filter(Boolean)
    .reduce<unknown>((acc, key) => {
      if (acc && typeof acc === 'object' && !Array.isArray(acc)) {
        return (acc as Record<string, unknown>)[key];
      }
      return undefined;
    }, obj);
}

function recordsKeyOf(draft: Draft) {
  return draft.usersKey.trim() || 'users';
}

function idKeyOf(draft: Draft) {
  return draft.externalIdKey.trim() || 'id';
}

function previewPayload(draft: Draft, test: TestOutcome | null): unknown {
  if (test && !test.ok) {
    const body: Record<string, unknown> = {};
    setAtPath(body, draft.errorMessageKey.trim() || 'error.message', 'Authorization is not connected.');
    return body;
  }

  const idKey = idKeyOf(draft);
  const records = SAMPLE_RECORDS.map((row) => {
    const rec: Record<string, unknown> = { ...row };
    if (!(idKey in rec)) rec[idKey] = row.id;
    return rec;
  });

  const body: Record<string, unknown> = {};
  setAtPath(body, recordsKeyOf(draft), records);
  const messageKey = draft.successMessageKey.trim();
  if (messageKey) {
    setAtPath(body, messageKey, test?.ok ? 'Accounts fetched.' : 'OK');
  }
  return body;
}

/** One half of a call card — the call or its mapping — with that half's own status. */
function StageButton({
  icon,
  label,
  status,
  active,
  onClick,
}: {
  /** Outlined, in the icon ink — it names the kind of step, not its state. */
  icon: React.ReactNode;
  label: string;
  status: StageStatus;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-current={active ? 'step' : undefined}
      className={[
        // A transparent border at rest, so the selected outline doesn't shift the row.
        'flex h-10 w-full items-center gap-2.5 rounded-md border px-2.5 text-left transition-colors',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
        active
          ? 'border-brand bg-surface text-text-primary'
          : 'border-transparent text-text-secondary hover:bg-surface-hover hover:text-text-primary',
      ].join(' ')}
    >
      <span className="grid shrink-0 place-items-center text-icon" aria-hidden>
        {icon}
      </span>
      <span className={`min-w-0 flex-1 truncate ${active ? 'text-body-sm-strong' : 'text-body-sm'}`}>{label}</span>
      <StageStatusIcon status={status} />
    </button>
  );
}

function ResponsePreview({
  draft,
  test,
  testing,
  testBlocked,
  onTest,
  onHide,
}: {
  draft: Draft;
  test: TestOutcome | null;
  testing: boolean;
  /** Why the call can't be tried yet, or null. */
  testBlocked: string | null;
  onTest: () => void;
  onHide: () => void;
}) {
  const payload = previewPayload(draft, test);
  const failed = test?.ok === false;
  const message = getAtPath(payload, draft.successMessageKey.trim());
  const error = getAtPath(payload, draft.errorMessageKey.trim() || 'error.message');
  const status = failed ? '401' : draft.successStatusCode.trim() || '200';

  return (
    <aside
      aria-label="Response"
      aria-live="polite"
      className="flex h-full w-[360px] shrink-0 flex-col border-l border-border bg-subtle"
    >
      {/* Same header as the attribute mapping suggestions panel: flat white bar, filled icon, hide chevron. */}
      <header className="shrink-0 border-b border-border bg-surface px-4 pb-3 pt-4">
        <div className="flex items-center gap-3">
          <SettingsEthernet sx={{ fontSize: 18 }} className="shrink-0 text-icon" aria-hidden />
          <h3 className="min-w-0 flex-1 truncate text-body-sm-strong text-text-primary">Response</h3>
          {/* Once there is a result, run it again from here; the status code is in the result below. */}
          {test && (
            <Tooltip title={testBlocked ?? 'Send the request again.'}>
              <span className="inline-flex">
                <Button
                  size="xs"
                  variant="tertiary"
                  startIcon={<Refresh sx={{ fontSize: 14 }} />}
                  loading={testing}
                  disabled={testBlocked !== null}
                  onClick={onTest}
                >
                  Retry
                </Button>
              </span>
            </Tooltip>
          )}
          <Tooltip title="Hide Response">
            <button
              type="button"
              onClick={onHide}
              aria-label="Hide Response"
              className="-mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <ChevronRight sx={{ fontSize: 18 }} />
            </button>
          </Tooltip>
        </div>
      </header>

      {!test ? (
        <div className="min-h-0 flex-1">
          <EmptyState
            icon={<SettingsEthernet />}
            title={testing ? 'Calling the application…' : 'Test API Call Connection'}
            description={testing ? undefined : 'Run this request once to confirm it reaches the application.'}
            action={
              <Tooltip title={testBlocked ?? ''}>
                <span className="inline-flex">
                  <Button
                    size="sm"
                    variant="secondary"
                    startIcon={<PlayArrowOutlined sx={{ fontSize: 18 }} />}
                    loading={testing}
                    disabled={testBlocked !== null}
                    onClick={onTest}
                  >
                    Test Connection
                  </Button>
                </span>
              </Tooltip>
            }
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
          <Card padding="none">
            <InfoRowGroup>
              <InfoRow
                label="Status"
                value={<StatusChip intent={failed ? 'danger' : 'success'} label={status} />}
              />
              {/* Just the outcome: the status and the application's own message (its error on a failure). */}
              <InfoRow
                label="Message"
                value={String((failed ? error : draft.successMessageKey.trim() ? message : null) ?? '—')}
                valueWrap
              />
            </InfoRowGroup>
          </Card>
          <div className="flex min-h-0 flex-1 flex-col gap-1.5">
            <p className="text-overline uppercase text-text-tertiary">Payload</p>
            <JsonView value={payload} label="response payload" fill tone="onSubtle" />
          </div>
        </div>
      )}
    </aside>
  );
}

/** Every attribute of one record, nested ones as dot paths ("name.givenName"), with a sample. */
function flattenRecord(rec: unknown, prefix = ''): { path: string; sample: string }[] {
  if (!rec || typeof rec !== 'object' || Array.isArray(rec)) return [];
  return Object.entries(rec as Record<string, unknown>).flatMap(([key, v]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    return v && typeof v === 'object' && !Array.isArray(v)
      ? flattenRecord(v, path)
      : [{ path, sample: Array.isArray(v) ? `[${v.length} items]` : String(v) }];
  });
}

/**
 * Fetched Attributes — the mapping step's side panel: every attribute the saved API call's test
 * response returned, read from its first record, each with a sample value and a copy button. A
 * read-only reference — no test or retry here; that lives on API Call Configuration. It collapses
 * to a rail to give the mapping the full width. The admin
 * copies a name and pastes it into App Attribute instead of retyping it from a JSON tree.
 */
function FetchedAttributes({ draft, updatedAt }: { draft: Draft; updatedAt?: string }) {
  const [query, setQuery] = React.useState('');
  // Collapses to a slim rail, as the Response panel does on API Call Configuration, to give the
  // mapping table the full width.
  const [collapsed, setCollapsed] = React.useState(false);
  const records = getAtPath(previewPayload(draft, { ok: true, title: '', detail: '' }), recordsKeyOf(draft));
  const first = Array.isArray(records) ? records[0] : null;
  const attributes = flattenRecord(first);
  const q = query.trim().toLowerCase();
  const shown = q ? attributes.filter((a) => a.path.toLowerCase().includes(q)) : attributes;

  if (collapsed) {
    return (
      <aside aria-label="Fetched Attributes" className="flex h-full w-12 shrink-0 flex-col items-center gap-3 border-l border-border bg-subtle pt-4">
        <Tooltip title="Show Fetched Attributes">
          <button
            type="button"
            onClick={() => setCollapsed(false)}
            aria-label="Show Fetched Attributes"
            className="grid h-8 w-8 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
          >
            <ChevronLeft sx={{ fontSize: 18 }} />
          </button>
        </Tooltip>
        <SettingsEthernet sx={{ fontSize: 18 }} className="text-icon" aria-hidden />
      </aside>
    );
  }

  return (
    <aside aria-label="Fetched Attributes" className="flex h-full w-[300px] shrink-0 flex-col border-l border-border bg-subtle">
      <header className="shrink-0 border-b border-border bg-surface px-4 py-4">
        <div className="flex items-center gap-3">
          <SettingsEthernet sx={{ fontSize: 18 }} className="shrink-0 text-icon" aria-hidden />
          <h3 className="min-w-0 flex-1 truncate text-body-sm-strong text-text-primary">
            Fetched Attributes ({attributes.length})
          </h3>
          <Tooltip title="Hide Fetched Attributes">
            <button
              type="button"
              onClick={() => setCollapsed(true)}
              aria-label="Hide Fetched Attributes"
              className="-my-1 -mr-1 grid h-7 w-7 shrink-0 place-items-center rounded-md text-icon hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
            >
              <ChevronRight sx={{ fontSize: 18 }} />
            </button>
          </Tooltip>
        </div>
      </header>

      {attributes.length === 0 ? (
        <div className="min-h-0 flex-1">
          <EmptyState
            icon={<SettingsEthernet />}
            title="No Attributes Fetched"
            description="The test response has no records to read attributes from."
          />
        </div>
      ) : (
        <div className="flex min-h-0 flex-1 flex-col gap-3 p-4">
          {/* When the call these attributes come from was last saved — how fresh the list is. */}
          {updatedAt && (
            <p className="flex items-center gap-1.5 text-caption text-text-secondary">
              <ScheduleOutlined sx={{ fontSize: 14 }} className="shrink-0 text-icon-subtle" aria-hidden />
              Last updated {formatDateTime(updatedAt)}
            </p>
          )}
          <Input
            size="sm"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search attributes e.g. userName"
            aria-label="Search fetched attributes"
            startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
          />
          <div className="ds-scroll min-h-0 flex-1 overflow-y-auto rounded-lg border border-border bg-surface">
            {shown.length ? (
              <ul className="divide-y divide-border-subtle" aria-label="Fetched attributes">
                {shown.map((a) => (
                  <li key={a.path} className="flex items-center gap-3 py-2 pl-3 pr-2">
                    <div className="min-w-0 flex-1">
                      <span className="block truncate font-mono text-body-sm text-text-primary" title={a.path}>
                        {a.path}
                      </span>
                      <p className="truncate text-caption text-text-tertiary" title={a.sample}>
                        {a.sample}
                      </p>
                    </div>
                    <CopyButton value={a.path} label={`attribute ${a.path}`} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="px-3 py-6 text-center text-caption text-text-secondary">
                No attribute matches &ldquo;{query.trim()}&rdquo;.
              </p>
            )}
          </div>
        </div>
      )}
    </aside>
  );
}

function ToggleRow({
  label,
  hint,
  checked,
  onChange,
}: {
  label: string;
  hint: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  const id = React.useId();
  return (
    <div className="flex items-center justify-between gap-3 rounded-lg bg-subtle px-4 py-3">
      <label htmlFor={id} className="flex items-center gap-1.5 text-body-sm-strong text-text-primary">
        {label}
        <Tooltip title={hint}>
          <span tabIndex={0} aria-label={hint} className="inline-flex shrink-0 text-icon-subtle">
            <InfoOutlined sx={{ fontSize: 15 }} />
          </span>
        </Tooltip>
      </label>
      <Switch id={id} checked={checked} onChange={(e) => onChange(e.target.checked)} inputProps={{ 'aria-label': label }} />
    </div>
  );
}
