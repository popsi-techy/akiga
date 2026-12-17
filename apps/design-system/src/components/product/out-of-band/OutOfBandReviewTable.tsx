'use client';

/**
 * Which changes made outside IGA need review: a row per change type with Needs Detection and
 * (attribute changes only) the attributes watched. Select rows to change several at once. Who
 * reviews them is set apart, in ReviewerFields.
 *
 * Shared by one application's review setup and an Out-of-Band Detection Policy. Controlled: the
 * caller owns the rules and decides when they are saved.
 */
import * as React from 'react';
import RuleOutlined from '@mui/icons-material/RuleOutlined';
import DoneAllOutlined from '@mui/icons-material/DoneAllOutlined';
import TuneOutlined from '@mui/icons-material/TuneOutlined';
import {
  Button,
  ChipPicker,
  DataTable,
  IdentityCell,
  Modal,
  MultiSelect,
  Radio,
  Section,
  StatusChip,
  Switch,
  type Column,
} from '@ds/components';
import { EVENT_KINDS, type EventKind } from '@/data/connection-events';
import {
  OOB_CHANGE_TYPES,
  OOB_SUBJECT_EVENT,
  type OobChangeType,
  type OobReviewRules,
  type WatchableAttribute,
} from '@/data/out-of-band';

type Row = (typeof OOB_CHANGE_TYPES)[number];

const typesOf = (ids: string[]) => ids as OobChangeType[];

export function OutOfBandReviewTable({
  value: draft,
  onChange,
  attributes,
  eventState,
  fillHeight = false,
}: {
  value: OobReviewRules;
  onChange: (rules: OobReviewRules) => void;
  /** The attributes a change can be watched on. */
  attributes: WatchableAttribute[];
  /** For one application: whether the fetch that finds a change runs. Adds the Event Type column. */
  eventState?: (kind: EventKind) => 'on' | 'off' | 'none';
  /** Fills its container, with the footer pinned. The container needs a definite height. */
  fillHeight?: boolean;
}) {
  const setDraft = (change: (d: OobReviewRules) => OobReviewRules) => onChange(change(draft));
  const [selected, setSelected] = React.useState<string[]>([]);
  const [attributeEdit, setAttributeEdit] = React.useState<{ watch: 'all' | 'selected'; watchedAttributes: string[] } | null>(null);

  const attributeLabel = React.useMemo(() => new Map(attributes.map((a) => [a.id, a.label])), [attributes]);
  // Turning attribute changes on watches every attribute; Custom is a narrowing the admin opts into.
  const setReview = (types: OobChangeType[], on: boolean) =>
    setDraft((d) => ({
      ...d,
      detect: { ...d.detect, ...Object.fromEntries(types.map((t) => [t, on])) },
      watch: on && types.includes('attribute-changed') && !d.detect['attribute-changed'] ? 'all' : d.watch,
    }));

  const columns: Column<Row>[] = [
    {
      id: 'change',
      header: 'Task',
      wrap: true,
      render: (t) => <IdentityCell name={t.changeLabel} email={t.description} kind="entity" />,
    },
    {
      id: 'review',
      header: 'Needs Detection',
      width: 156,
      render: (t) => (
        <Switch checked={draft.detect[t.id]} onChange={(_, v) => setReview([t.id], v)} inputProps={{ 'aria-label': `${t.changeLabel} needs detection` }} />
      ),
    },
    {
      id: 'attributes',
      header: 'Attributes',
      width: 180,
      render: (t) => {
        if (t.id !== 'attribute-changed' || !draft.detect[t.id]) return <span className="text-text-tertiary">—</span>;
        const items =
          draft.watch === 'all'
            ? [{ id: 'all', name: `All Attributes (${attributes.length})` }]
            : draft.watchedAttributes.map((id) => ({ id, name: attributeLabel.get(id) ?? id }));
        return (
          <ChipPicker
            compact
            items={items}
            addLabel="Select Attributes"
            editLabel={`Attributes to watch: ${items.map((i) => i.name).join(', ')}. Edit.`}
            onClick={() => setAttributeEdit({ watch: draft.watch, watchedAttributes: draft.watchedAttributes })}
          />
        );
      },
    },
  ];

  // Only one application has connections to report on; a policy's rules hold whatever they are.
  if (eventState) {
    columns.splice(1, 0, {
      id: 'sync',
      header: 'Event Type',
      width: 240,
      render: (t) => {
        const kind = OOB_SUBJECT_EVENT[t.subject];
        const state = eventState(kind);
        const fetch = EVENT_KINDS.find((k) => k.value === kind)?.label ?? '';
        return (
          // The fetch that finds this change, then whether that connection is on.
          <span className="flex min-w-0 items-center gap-2">
            <span className="min-w-0 truncate">{fetch}</span>
            <span className="inline-flex shrink-0">
              {state === 'on' ? (
                <StatusChip intent="success" label="Enabled" />
              ) : state === 'off' ? (
                <StatusChip intent="warning" label="Disabled" />
              ) : (
                <StatusChip intent="neutral" label="Not Configured" />
              )}
            </span>
          </span>
        );
      },
    });
  }

  return (
    <>
      <DataTable<Row>
        layout="fixed"
        fillHeight={fillHeight}
        columns={columns}
        rows={OOB_CHANGE_TYPES}
        selectable
        selectedIds={selected}
        onSelectionChange={setSelected}
        selectionToolbar={
          <>
            <Button variant="tertiary" size="sm" startIcon={<RuleOutlined sx={{ fontSize: 18 }} />} onClick={() => (setReview(typesOf(selected), true), setSelected([]))}>
              Require Review
            </Button>
            <Button variant="tertiary" size="sm" startIcon={<DoneAllOutlined sx={{ fontSize: 18 }} />} onClick={() => (setReview(typesOf(selected), false), setSelected([]))}>
              Auto-Approve
            </Button>
          </>
        }
      />

      <Modal
        open={attributeEdit !== null}
        onClose={() => setAttributeEdit(null)}
        width={520}
        icon={<TuneOutlined />}
        title="Choose Attributes to Watch"
        subtitle="Pick the account attributes whose changes are held for review. Changes to other attributes are approved automatically."
        footer={
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setAttributeEdit(null)}>
              Cancel
            </Button>
            <Button
              disabled={attributeEdit?.watch === 'selected' && attributeEdit.watchedAttributes.length === 0}
              onClick={() => {
                if (attributeEdit) onChange({ ...draft, ...attributeEdit });
                setAttributeEdit(null);
              }}
            >
              Apply
            </Button>
          </div>
        }
      >
        {attributeEdit ? (
          <Section title="Watch">
            <div role="radiogroup" aria-label="Attributes to watch" className="flex items-center gap-6">
              <Radio checked={attributeEdit.watch === 'all'} onChange={() => setAttributeEdit({ ...attributeEdit, watch: 'all' })} label={`All Attributes (${attributes.length})`} />
              <Radio checked={attributeEdit.watch === 'selected'} onChange={() => setAttributeEdit({ ...attributeEdit, watch: 'selected' })} label="Custom" />
            </div>
            {attributeEdit.watch === 'selected' ? (
              <div className="mt-3">
                <MultiSelect
                  ariaLabel="Attributes to watch"
                  options={[...attributes.filter((a) => a.group === 'standard'), ...attributes.filter((a) => a.group === 'custom')].map((a) => ({
                    value: a.id,
                    label: a.label,
                    group: attributes.some((x) => x.group === 'custom') ? (a.group === 'custom' ? 'Custom Attributes' : 'Predefined Attributes') : undefined,
                  }))}
                  value={attributeEdit.watchedAttributes}
                  onChange={(v) => setAttributeEdit({ ...attributeEdit, watchedAttributes: v })}
                  emptyLabel="Select attributes"
                  maxChips={3}
                  selectAll
                  searchable
                  searchPlaceholder="Search attributes"
                />
                {attributeEdit.watchedAttributes.length === 0 ? <p role="alert" className="mt-1 text-caption text-danger">Choose at least one attribute, or watch all of them.</p> : null}
              </div>
            ) : null}
          </Section>
        ) : null}
      </Modal>
    </>
  );
}
