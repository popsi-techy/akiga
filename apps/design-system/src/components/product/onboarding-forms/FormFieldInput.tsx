'use client';

import * as React from 'react';
import {
  Checkbox,
  DatePicker,
  FileAttachmentField,
  InfoTip,
  Input,
  MultiSelect,
  Radio,
  Select,
  type FileAttachment,
} from '@ds/components';
import { isFullWidth, type FormField } from '@/data/onboarding-forms';
import { FormSectionHeading } from './FormSections';
import { formatDate } from '@/lib/datetime';

/*
 * Every answer is kept as a string, so a request stores one shape whatever the field:
 * multi-select is a JSON list, a checkbox "yes", a date range "from|to", files their names.
 * Empty is always "", so a required check is the same for every type.
 */
const readList = (v: string): string[] => {
  if (!v) return [];
  try {
    const x = JSON.parse(v);
    return Array.isArray(x) ? x.map(String) : [];
  } catch {
    return [];
  }
};
const writeList = (xs: string[]) => (xs.length ? JSON.stringify(xs) : '');
const today = () => new Date().toISOString().slice(0, 10);
const cleanOptions = (f: FormField) => (f.options ?? []).map((o) => o.trim()).filter(Boolean);

/** A saved answer as people read it: a list as words, dates as dates. */
export function answerText(field: FormField, value: string): string {
  if (field.type === 'multi-select') return readList(value).join(', ') || value;
  if (field.type === 'checkbox') return value === 'yes' ? 'Yes' : value;
  if (field.type === 'date') return formatDate(value);
  if (field.type === 'date-range') return value.split('|').filter(Boolean).map((d) => formatDate(d)).join(' to ');
  return value;
}

/** Why an answer cannot be sent, or undefined. The request drawer and the builder preview both check with this. */
export function fieldError(field: FormField, value: string): string | undefined {
  if (field.type === 'section') return undefined;
  const label = field.label.trim() || 'This field';
  const v = value.trim();
  if (field.type === 'date-range') {
    const [from, to] = value.split('|');
    if (field.required && (!from || !to)) return `Pick both dates for ${label}.`;
    if (from && to && from > to) return 'The end date is before the start date.';
    return undefined;
  }
  if (!v) return field.required ? (field.type === 'checkbox' ? 'Tick this to continue.' : `Enter ${label}.`) : undefined;
  if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) return 'Enter an email address e.g. ana@acme.com.';
  if (field.type === 'phone' && !/^\+?[\d\s().-]{7,}$/.test(v)) return 'Enter a phone number e.g. +91 98200 12345.';
  if (field.minLength != null && v.length < field.minLength) return `Enter at least ${field.minLength} characters.`;
  if (field.maxLength != null && v.length > field.maxLength) return `Enter at most ${field.maxLength} characters.`;
  if (field.type === 'number') {
    const n = Number(v);
    if (Number.isNaN(n)) return 'Enter a number.';
    if (field.min != null && n < field.min) return `Enter ${field.min} or more.`;
    if (field.max != null && n > field.max) return `Enter ${field.max} or less.`;
  }
  return undefined;
}

/** The label every type shares, the same as the DS Input's, for types that draw their own. */
function FieldLabel({ label, required, help }: { label: string; required: boolean; help?: string }) {
  return (
    <p className="mb-1.5 flex items-center gap-1.5 text-body-sm-strong text-text-primary">
      <span>
        {label}
        {required && (
          <span aria-hidden className="ml-0.5 text-danger">*</span>
        )}
      </span>
      {help ? <InfoTip content={help} /> : null}
    </p>
  );
}

/** Only the error shows under a field; help text sits in an info icon beside the label. */
function Below({ error }: { error?: string }) {
  return error ? (
    <p role="alert" className="mt-1.5 text-caption text-danger">
      {error}
    </p>
  ) : null;
}

/**
 * One onboarding form field as a requester fills it in. The request drawer and the form builder's
 * preview both draw fields with this, so the preview is exactly what requesters see.
 */
export function FormFieldInput({
  field,
  value,
  onChange,
  error,
  disabled,
}: {
  field: FormField;
  value: string;
  onChange: (value: string) => void;
  error?: string;
  /** Drawn as the requester sees it, but not fillable. */
  disabled?: boolean;
}) {
  const label = field.label.trim() || 'Untitled Field';
  const example = field.placeholder?.trim();
  const placeholder = example ? `Enter ${label} ${example}` : `Enter ${label}`;
  const help = field.helpText?.trim() || undefined;
  const options = cleanOptions(field);
  const [files, setFiles] = React.useState<FileAttachment[]>([]);
  const rule = field.dateRule ?? 'any';
  const min = rule === 'future' ? today() : undefined;
  const max = rule === 'past' ? today() : undefined;

  switch (field.type) {
    case 'section':
      return <FormSectionHeading heading={field.label} icon={field.icon} hint={help} />;
    case 'dropdown':
      return (
        <Select
          label={label}
          required={field.required}
          options={options.map((o) => ({ value: o, label: o }))}
          value={value}
          onChange={onChange}
          placeholder={`Select ${label}`}
          // A long list is searched, not scrolled.
          searchable={options.length > 8}
          searchPlaceholder={`Search ${label}`}
          hint={help}
          error={error}
          disabled={disabled}
          fullWidth
        />
      );
    case 'multi-select':
      return (
        <div>
          <FieldLabel label={label} required={field.required} help={help} />
          <MultiSelect
            ariaLabel={label}
            options={options.map((o) => ({ value: o, label: o }))}
            searchable={options.length > 8}
            value={readList(value)}
            onChange={(xs) => onChange(writeList(xs))}
            placeholder={`Select ${label}`}
            disabled={disabled}
          />
          <Below error={error} />
        </div>
      );
    case 'radio':
      return (
        <div role="radiogroup" aria-label={label}>
          <FieldLabel label={label} required={field.required} help={help} />
          <div className="flex flex-wrap gap-x-5 gap-y-2">
            {(options.length ? options : ['Option 1']).map((o) => (
              <Radio key={o} label={o} checked={value === o} onChange={() => onChange(o)} disabled={disabled} />
            ))}
          </div>
          <Below error={error} />
        </div>
      );
    case 'checkbox':
      return (
        <div>
          <Checkbox
            label={
              <span className="text-body-sm text-text-primary">
                {label}
                {field.required && (
                  <span aria-hidden className="ml-0.5 text-danger">*</span>
                )}
                {help ? <InfoTip content={help} className="ml-1.5 align-middle" /> : null}
              </span>
            }
            checked={value === 'yes'}
            onChange={(on) => onChange(on ? 'yes' : '')}
            disabled={disabled}
          />
          <Below error={error} />
        </div>
      );
    case 'date':
      return (
        <div>
          <FieldLabel label={label} required={field.required} help={help} />
          <DatePicker ariaLabel={label} value={value} onChange={(v) => onChange(v)} min={min} max={max} disabled={disabled} />
          <Below error={error} />
        </div>
      );
    case 'date-range': {
      const [from = '', to = ''] = value.split('|');
      const set = (f: string, t: string) => onChange(f || t ? `${f}|${t}` : '');
      return (
        <div>
          <FieldLabel label={label} required={field.required} help={help} />
          <div className="grid grid-cols-2 gap-3">
            <DatePicker ariaLabel={`${label} from`} value={from} onChange={(v) => set(v, to)} min={min} max={to || max} disabled={disabled} />
            <DatePicker ariaLabel={`${label} to`} value={to} onChange={(v) => set(from, v)} min={from || min} max={max} disabled={disabled} />
          </div>
          <Below error={error} />
        </div>
      );
    }
    case 'file':
      return (
        <FileAttachmentField
          label={field.required ? `${label} *` : label}
          files={files}
          kinds={field.fileKinds?.length ? field.fileKinds : undefined}
          maxFiles={field.maxFiles ?? 1}
          disabled={disabled}
          onChange={(next) => {
            setFiles(next);
            onChange(next.map((x) => x.name).join('\n'));
          }}
          hint={help}
          error={error}
        />
      );
    default:
      return (
        <Input
          label={label}
          required={field.required}
          type={field.type === 'number' ? 'number' : field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : 'text'}
          multiline={field.type === 'long-text'}
          minRows={field.type === 'long-text' ? 3 : undefined}
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          hint={help}
          error={error}
          disabled={disabled}
        />
      );
  }
}

/** Full-row fields span both columns of the two-column form grid. */
export const fieldSpan = (f: FormField) => (isFullWidth(f) ? 'col-span-2' : '');
