'use client';

import * as React from 'react';
import AddOutlined from '@mui/icons-material/AddOutlined';
import DeleteOutline from '@mui/icons-material/DeleteOutline';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Button, Combobox, Input, Select, Tooltip, type ComboboxOption } from '@ds/components';
import {
  ATTRIBUTE_SOURCES,
  IGA_ATTRIBUTES,
  formatDateSample,
  mappingComplete,
  needsDateFormat,
  sourceForIgaAttribute,
  type AttributeMapping,
} from '@/data/connection-events';
import { listCustomAttributes } from '@/data/custom-attributes';
import { useAdminSettings } from '../settings/SettingsChrome';

const PREDEFINED_GROUP = 'Predefined Attributes';
const CUSTOM_GROUP = 'Custom Attributes';

/**
 * One list for the IGA attribute in two groups: the predefined catalog attributes, then the
 * tenant's custom attributes from System settings › Custom attributes. The catalog's own
 * "Custom user field" family is left out — those are defined in System settings now.
 */
function useIgaAttributeOptions() {
  const [custom, setCustom] = React.useState<{ value: string; label: string }[]>([]);
  React.useEffect(() => {
    const load = () => setCustom(listCustomAttributes().map((c) => ({ value: c.attributeName, label: c.displayName })));
    load();
    // "Create custom attribute" opens Settings in a new tab — pick up what was made there
    // when the admin comes back, so it is in the list without a reload (which would lose
    // the unsaved mapping).
    window.addEventListener('focus', load);
    window.addEventListener('storage', load);
    return () => {
      window.removeEventListener('focus', load);
      window.removeEventListener('storage', load);
    };
  }, []);
  return React.useMemo(() => {
    const predefined = ATTRIBUTE_SOURCES.filter((src) => src.value !== 'custom-user').flatMap((src) =>
      IGA_ATTRIBUTES[src.value].map((a) => ({ ...a, group: PREDEFINED_GROUP })),
    );
    return { options: [...predefined, ...custom.map((c) => ({ ...c, group: CUSTOM_GROUP }))], custom };
  }, [custom]);
}

/** Read once — column-level format gate: mismatch skips updating this field on sync. */
const SOURCE_DATE_PATTERN_HINT =
  'Enter how dates are written in the application field — for example dd/MM/yyyy or yyyy-MM-dd. On sync, IGA checks the column against this pattern. If it does not match, this field is not updated.';

export const blankMappingRow = (i: number): AttributeMapping => ({
  id: `m-${Date.now().toString(36)}-${i}`,
  source: 'user-profile',
  attributeType: 'predefined',
  applicationField: '',
  igaAttribute: '',
  expression: '',
});

// Read left to right as the data flows: the app field, how it is transformed, then where it lands in IGA.
// Three equal columns, so no header or value is cut short in a narrow panel.
const COLS = 'grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_36px] gap-2.5';

const HEADER_DEFS: { label: string; hint?: string }[] = [
  { label: 'App Attribute' },
  {
    label: 'Transformation',
    hint: 'Optional. Reference attributes in square brackets and quote literal text — for example [firstName] + " " + [lastName].',
  },
  { label: 'IGA Attribute' },
  { label: '' },
];

function HeaderCells() {
  return (
    <>
      {HEADER_DEFS.map((h, i) => (
        <span
          key={i}
          className="flex min-w-0 items-center gap-1 text-caption-strong uppercase tracking-wider text-text-tertiary"
        >
          {/* Headers are never cut: a long one ("Transformation") wraps in its own column. */}
          <span className="min-w-0 break-words">
            {h.label}
          </span>
          {h.hint && (
            <Tooltip title={h.hint}>
              <span tabIndex={0} aria-label={h.hint} className="inline-flex shrink-0 text-icon-subtle">
                <InfoOutlined sx={{ fontSize: 14 }} />
              </span>
            </Tooltip>
          )}
        </span>
      ))}
    </>
  );
}

/**
 * The mapping table itself — used in the event drawer Mapping tab and the
 * standalone mapping drawer. Save lives with the parent; this only edits rows.
 *
 * `fillHeight` frames it as a bordered card that owns its height: the column header stays
 * pinned at the top, the rows scroll between, and Add attribute stays pinned at the bottom.
 * Without it, the table lays out inline and the surrounding surface handles scrolling.
 */
export function AttributeMappingEditor({
  rows,
  onChange,
  applicationName,
  touched,
  fillHeight = false,
  fieldSuggestions = [],
  highlightIds = [],
}: {
  rows: AttributeMapping[];
  onChange: (rows: AttributeMapping[]) => void;
  applicationName: string;
  touched?: boolean;
  fillHeight?: boolean;
  /** App attribute suggestions (detected in the response, already used, standard). */
  fieldSuggestions?: ComboboxOption[];
  /** Rows just filled from elsewhere (an applied suggestion), tinted briefly. */
  highlightIds?: string[];
}) {
  const { options: igaOptions, custom } = useIgaAttributeOptions();
  // Only an admin can open System settings to create one.
  const canCreateAttribute = useAdminSettings();
  /** The list, plus a row's current value if it is no longer offered (e.g. a deleted custom attribute). */
  const optionsFor = (value: string) =>
    !value || igaOptions.some((o) => o.value === value)
      ? igaOptions
      : [...igaOptions, { value, label: value, group: CUSTOM_GROUP }];

  const rowClass = (id: string) =>
    `${COLS} items-start rounded-md py-3 transition-colors duration-700 ${
      highlightIds.includes(id) ? 'bg-brand-subtle' : ''
    }`;
  const update = (id: string, patch: Partial<AttributeMapping>) =>
    onChange(rows.map((r) => (r.id === id ? { ...r, ...patch } : r)));

  const addRow = () => onChange([...rows, blankMappingRow(rows.length)]);
  const removeRow = (id: string) => onChange(rows.filter((r) => r.id !== id));

  const started = rows.filter(
    (r) => r.applicationField.trim() !== '' || r.igaAttribute !== '' || r.expression.trim() !== '',
  );

  const rowCells = (row: AttributeMapping) => {
    const hasExpression = row.expression.trim() !== '';
    const bad = Boolean(touched && started.includes(row) && !mappingComplete(row));
    const dated = needsDateFormat(row);
    const sample = dated ? formatDateSample(row.dateFormat ?? '') : null;
    return (
      <>
        {/* Pick a known field or type one — a suggestion can be edited after it is picked. */}
        <Combobox
          ariaLabel={`${applicationName} attribute`}
          placeholder="Enter field"
          value={row.applicationField}
          onChange={(v) => update(row.id, { applicationField: v })}
          options={fieldSuggestions}
          mono
          error={bad && !row.applicationField.trim() ? 'Name the field.' : undefined}
        />
        <Input
          aria-label="Transformation"
          placeholder="Enter expression"
          value={row.expression}
          onChange={(e) => update(row.id, { expression: e.target.value })}
        />
        {/* Type and attribute in one list: the family is the heading, custom attributes last. */}
        <div className="flex items-start gap-2">
          <div className="min-w-0 flex-1">
            <Select
              ariaLabel="IGA attribute"
              searchable
              searchPlaceholder="Search attributes"
              emptyText={(q) => `No attribute matches “${q}”`}
              menuAction={
                canCreateAttribute
                  ? {
                      label: 'Create Custom Attribute',
                      newTab: true,
                      href: (q) => `/iga/configurations/custom-attributes?create=1${q ? `&name=${encodeURIComponent(q)}` : ''}`,
                    }
                  : undefined
              }
              placeholder="Select attribute"
              options={optionsFor(row.igaAttribute)}
              value={hasExpression ? '' : row.igaAttribute}
              onChange={(v) => {
                const isCustom = custom.some((c) => c.value === v);
                update(row.id, {
                  igaAttribute: v,
                  attributeType: isCustom ? 'custom' : 'predefined',
                  source: isCustom ? 'custom-user' : sourceForIgaAttribute(v),
                  dateFormat: undefined,
                });
              }}
              disabled={hasExpression}
              helperText={hasExpression ? 'Set by the expression' : undefined}
              error={
                bad && row.applicationField.trim() !== '' && !hasExpression && row.igaAttribute === ''
                  ? 'Pick one or write an expression.'
                  : undefined
              }
            />
          </div>
          {dated && (
            <div className="w-[104px] shrink-0">
              <Input
                aria-label="Column Date Pattern"
                placeholder="dd/MM/yyyy"
                value={row.dateFormat ?? ''}
                onChange={(e) => update(row.id, { dateFormat: e.target.value })}
                endAdornment={
                  <Tooltip title={SOURCE_DATE_PATTERN_HINT}>
                    <span
                      tabIndex={0}
                      aria-label={SOURCE_DATE_PATTERN_HINT}
                      className="inline-flex shrink-0 text-icon-subtle"
                    >
                      <InfoOutlined sx={{ fontSize: 14 }} />
                    </span>
                  </Tooltip>
                }
                helperText={sample ? `e.g. ${sample}` : undefined}
                error={bad && (row.dateFormat ?? '').trim() === '' ? 'Enter the column date pattern.' : undefined}
              />
            </div>
          )}
        </div>
        <div className="flex justify-end pt-1">
          <Tooltip title="Remove">
            <button
              type="button"
              onClick={() => removeRow(row.id)}
              aria-label={`Remove mapping for ${row.applicationField || 'this field'}`}
              className="rounded-md p-1.5 text-icon hover:bg-surface-hover hover:text-danger"
            >
              <DeleteOutline sx={{ fontSize: 18 }} />
            </button>
          </Tooltip>
        </div>
      </>
    );
  };

  const emptyState = (
    <p className="py-8 text-center text-body-sm text-text-secondary">
      No attributes mapped. This event will not write any fields.
    </p>
  );

  if (fillHeight) {
    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border border-border bg-surface">
        {/* Pinned column header. */}
        <div className={`${COLS} shrink-0 items-center border-b border-border bg-subtle px-4 py-3`}>
          <HeaderCells />
        </div>

        {/* Scrolling rows. */}
        <div className="ds-scroll min-h-0 flex-1 overflow-y-auto px-4">
          {rows.length === 0
            ? emptyState
            : rows.map((row) => (
                <div key={row.id} className={rowClass(row.id)}>
                  {rowCells(row)}
                </div>
              ))}
        </div>

        {/* Pinned add control. */}
        <div className="shrink-0 border-t border-border px-4 py-3">
          <Button variant="secondary" size="sm" startIcon={<AddOutlined />} onClick={addRow}>
            Add Attribute
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="ds-scroll overflow-x-auto">
        <div className="min-w-[700px]">
          <div className={`${COLS} items-center border-b border-border pb-2`}>
            <HeaderCells />
          </div>
          <div>
            {rows.map((row) => (
              <div key={row.id} className={rowClass(row.id)}>
                {rowCells(row)}
              </div>
            ))}
          </div>
        </div>
      </div>

      {rows.length === 0 && emptyState}

      <Button variant="secondary" size="sm" startIcon={<AddOutlined />} onClick={addRow}>
        Add Attribute
      </Button>
    </div>
  );
}
