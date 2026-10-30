'use client';

import * as React from 'react';
import { DatePicker, Input, Select, Switch } from '@ds/components';
import type { CustomAttribute } from '@/data/custom-attributes';
import type { CustomValues } from '@/data/custom-attribute-values';
import { formatDate } from '@/lib/datetime';

/** Required and pattern checks, per attribute id — what a form shows and what blocks saving. */
export function customValueErrors(attributes: CustomAttribute[], values: CustomValues): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const a of attributes) {
    const v = (values[a.id] ?? '').trim();
    if (a.required && !v && a.fieldType !== 'toggle') errors[a.id] = `Enter ${a.displayName.toLowerCase()}.`;
    else if (v && a.validationRule && (a.fieldType === 'text' || a.fieldType === 'number')) {
      try {
        if (!new RegExp(a.validationRule).test(v)) errors[a.id] = `Does not match the expected format (${a.validationRule}).`;
      } catch {
        // An invalid rule is the settings page's problem, not this form's.
      }
    }
  }
  return errors;
}

/** A stored value as it reads on a detail page; null when nothing is set. */
export function formatCustomValue(attribute: CustomAttribute, value: string | undefined): string | null {
  const v = value?.trim();
  if (!v) return attribute.fieldType === 'toggle' ? 'No' : null;
  if (attribute.fieldType === 'date') return formatDate(`${v}T00:00:00.000Z`);
  if (attribute.fieldType === 'toggle') return v === 'true' ? 'Yes' : 'No';
  return v;
}

const PLACEHOLDER: Record<string, string> = {
  Floor: 'Enter floor e.g. 4',
  'Cost Center': 'Enter cost center e.g. CC-310',
  'Badge ID': 'Enter badge e.g. B-1042',
};

/**
 * The tenant's custom attributes as form fields, one control per field type, two to a row.
 * Required ones carry the red star; the validation rule is checked as the admin types.
 */
export function CustomAttributeFields({
  attributes,
  values,
  onChange,
  showErrors,
}: {
  attributes: CustomAttribute[];
  values: CustomValues;
  onChange: (next: CustomValues) => void;
  /** Show required errors — after the first save attempt. Pattern errors always show. */
  showErrors: boolean;
}) {
  const errors = customValueErrors(attributes, values);
  const set = (id: string, v: string) => onChange({ ...values, [id]: v });
  return (
    <div className="grid grid-cols-2 gap-4">
      {attributes.map((a) => {
        const v = values[a.id] ?? '';
        const error = errors[a.id] && (showErrors || v) ? errors[a.id] : undefined;
        if (a.fieldType === 'date') {
          return (
            <div key={a.id} className="flex flex-col gap-1.5">
              <span className="text-body-sm-strong text-text-primary">
                {a.displayName}
                {a.required ? <span className="text-danger"> *</span> : null}
              </span>
              <DatePicker ariaLabel={a.displayName} value={v} onChange={(next) => set(a.id, next)} />
              {error ? <span className="text-caption text-danger">{error}</span> : null}
            </div>
          );
        }
        if (a.fieldType === 'select') {
          return (
            <Select
              key={a.id}
              label={a.displayName}
              required={a.required}
              placeholder={`Select ${a.displayName.toLowerCase()}`}
              options={a.options.map((o) => ({ value: o, label: o }))}
              value={v}
              onChange={(next) => set(a.id, next)}
              error={error}
            />
          );
        }
        if (a.fieldType === 'toggle') {
          return (
            <div key={a.id} className="flex items-center justify-between gap-3 rounded-md bg-subtle px-3 py-2">
              <span className="text-body-sm-medium text-text-primary">{a.displayName}</span>
              <Switch checked={v === 'true'} onChange={(_, on) => set(a.id, on ? 'true' : 'false')} aria-label={a.displayName} />
            </div>
          );
        }
        return (
          <Input
            key={a.id}
            label={a.displayName}
            required={a.required}
            type={a.fieldType === 'number' ? 'number' : 'text'}
            value={v}
            onChange={(e) => set(a.id, e.target.value)}
            placeholder={PLACEHOLDER[a.displayName] ?? `Enter ${a.displayName.toLowerCase()}`}
            error={error}
            fullWidth
          />
        );
      })}
    </div>
  );
}
