'use client';

import * as React from 'react';
import { DatePicker, Input, Select } from '@ds/components';
import type { FormField } from '@/data/onboarding-forms';

/**
 * One onboarding form field as a requester fills it in. The request drawer and the form builder's
 * preview both draw fields with this, so the preview is exactly what requesters see.
 */
export function FormFieldInput({
  field,
  value,
  onChange,
  error,
}: {
  field: FormField;
  value: string;
  onChange: (value: string) => void;
  error?: string;
}) {
  const label = field.label.trim() || 'Untitled Field';
  const placeholder = field.placeholder?.trim() ? `Enter ${label} ${field.placeholder.trim()}` : `Enter ${label}`;
  const help = field.helpText?.trim() || undefined;

  if (field.type === 'dropdown') {
    const options = (field.options ?? []).map((o) => o.trim()).filter(Boolean);
    return (
      <Select
        label={label}
        required={field.required}
        options={options.map((o) => ({ value: o, label: o }))}
        value={value}
        onChange={onChange}
        placeholder={`Select ${label}`}
        helperText={error ? undefined : help}
        error={error}
        fullWidth
      />
    );
  }
  if (field.type === 'date') {
    return (
      <div>
        <DatePicker label={label} required={field.required} value={value} onChange={(v) => onChange(v)} />
        {error ? <p role="alert" className="mt-1.5 text-caption text-danger">{error}</p> : help ? <p className="mt-1.5 text-caption text-text-secondary">{help}</p> : null}
      </div>
    );
  }
  return (
    <Input
      label={label}
      required={field.required}
      type={field.type === 'number' ? 'number' : 'text'}
      multiline={field.type === 'long-text'}
      minRows={field.type === 'long-text' ? 3 : undefined}
      placeholder={placeholder}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      helperText={error ? undefined : help}
      error={error}
    />
  );
}

/** Long text spans both columns of the two-column form grid. */
export const fieldSpan = (f: FormField) => (f.type === 'long-text' ? 'col-span-2' : '');
