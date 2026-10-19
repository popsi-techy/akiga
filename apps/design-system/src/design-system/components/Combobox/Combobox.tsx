'use client';

import * as React from 'react';
import Autocomplete from '@mui/material/Autocomplete';
import { Input } from '../Input/Input';
import { MenuGroupHeading } from '../Menu/MenuGroupHeading';

export interface ComboboxOption {
  /** What gets written into the field when the option is picked. */
  value: string;
  /** Short context on the right of the option, e.g. a sample value or "In use". */
  hint?: string;
  /** Heading the option sits under in the list — "Detected in response", "SCIM schema". */
  group?: string;
}

export interface ComboboxProps {
  value: string;
  onChange: (value: string) => void;
  /** Suggestions. The field still accepts anything typed — these only help. */
  options: ComboboxOption[];
  label?: string;
  placeholder?: string;
  ariaLabel?: string;
  error?: string;
  helperText?: React.ReactNode;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  /** Monospace the value and options — for field names, keys and paths. @default false */
  mono?: boolean;
}

/**
 * Combobox — a text field with suggestions.
 *
 * For a value the product can usually predict but must never restrict: an application
 * field name, a header key, a path. Typing filters the list; picking an option fills
 * the field; whatever is typed stays as typed, and the picked value can be edited after.
 * Options can be grouped (where each suggestion comes from) and carry a hint.
 *
 * Built on MUI Autocomplete in `freeSolo` mode, rendered through the DS Input so it is
 * the same height, border and label as every other field. Use Select when the value
 * must be one of a fixed list.
 */
export function Combobox({
  value,
  onChange,
  options,
  label,
  placeholder,
  ariaLabel,
  error,
  helperText,
  disabled,
  size = 'sm',
  mono = false,
}: ComboboxProps) {
  const byValue = React.useMemo(() => new Map(options.map((o) => [o.value, o])), [options]);
  const grouped = options.some((o) => o.group);
  // Grouped lists stay in group order (MUI groups adjacent options only).
  const ordered = React.useMemo(() => {
    if (!grouped) return options;
    const order: string[] = [];
    for (const o of options) if (!order.includes(o.group ?? '')) order.push(o.group ?? '');
    return [...options].sort((a, b) => order.indexOf(a.group ?? '') - order.indexOf(b.group ?? ''));
  }, [grouped, options]);
  const monoSx = mono ? { fontFamily: 'var(--ds-font-mono)' } : undefined;

  return (
    <Autocomplete<string, false, false, true>
      freeSolo
      disabled={disabled}
      options={ordered.map((o) => o.value)}
      groupBy={grouped ? (v) => byValue.get(v)?.group ?? '' : undefined}
      inputValue={value}
      onInputChange={(_, next) => onChange(next)}
      onChange={(_, next) => onChange(typeof next === 'string' ? next : '')}
      size="small"
      fullWidth
      openOnFocus
      autoHighlight={false}
      slotProps={{
        // The list is at least as wide as the field and never under 280px, anchored to the
        // field's right edge so in a narrow table column it opens leftward, not off the panel.
        popper: {
          placement: 'bottom-end',
          sx: { minWidth: 280 },
        },
        paper: {
          sx: {
            mt: 0.5,
            borderRadius: 'var(--ds-radius-md)',
            border: '1px solid var(--ds-color-border-default)',
            boxShadow: 'var(--ds-elevation-lg)',
          },
        },
      }}
      sx={{ '& .MuiAutocomplete-input': monoSx ?? {} }}
      renderOption={(props, option) => {
        const { key, ...rest } = props as React.HTMLAttributes<HTMLLIElement> & { key: string };
        const hint = byValue.get(option)?.hint;
        return (
          <li key={key} {...rest}>
            <span className="flex w-full min-w-0 items-center justify-between gap-3">
              <span className="min-w-0 truncate text-body-sm text-text-primary" style={monoSx}>
                {option}
              </span>
              {hint ? <span className="shrink-0 truncate text-caption text-text-tertiary">{hint}</span> : null}
            </span>
          </li>
        );
      }}
      renderGroup={(params) => (
        <li key={params.key}>
          {params.group ? <MenuGroupHeading first={String(params.key) === '0'}>{params.group}</MenuGroupHeading> : null}
          {/* Options under a heading sit one step in from it. */}
          <ul className={params.group ? 'p-0 [&>li]:!pl-6' : 'p-0'}>
            {params.children}
          </ul>
        </li>
      )}
      renderInput={(params) => (
        <Input
          {...params}
          label={label}
          placeholder={placeholder}
          aria-label={ariaLabel}
          error={error}
          helperText={helperText}
          size={size}
        />
      )}
    />
  );
}

export default Combobox;
