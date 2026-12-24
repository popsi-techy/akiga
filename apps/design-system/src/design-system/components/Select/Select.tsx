'use client';

import * as React from 'react';
import { FieldError } from '../Input/FieldError';
import { controlHeight, spacing, typography } from '../../tokens/tokens';
import TextField from '@mui/material/TextField';
import MenuItem from '@mui/material/MenuItem';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import AddOutlined from '@mui/icons-material/AddOutlined';
import OpenInNewOutlined from '@mui/icons-material/OpenInNewOutlined';
import ListSubheader from '@mui/material/ListSubheader';
import { Input } from '../Input/Input';
import { Tooltip } from '../Tooltip/Tooltip';
import { MenuGroupHeading, GROUPED_ITEM_INSET } from '../Menu/MenuGroupHeading';

/**
 * Select — a single-choice dropdown built on MUI's select-mode TextField.
 * Matches Input: the label sits ABOVE the box (standalone <label>), helper/error
 * below. The label is associated via aria-labelledby for accessibility.
 */
export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
  /**
   * Full sentence for a label that truncates in the menu. Shown on hover.
   * Omit it when the label already fits the row.
   */
  title?: string;
  /**
   * Category heading the option sits under. Consecutive options with the same group share
   * one heading; give every option a group, in group order, or none.
   */
  group?: string;
  /** Leading visual in a menu row: an app logo, an avatar. */
  icon?: React.ReactNode;
  /**
   * A second line under the label in the menu, e.g. a person's email. The field itself
   * still shows the label alone once picked. Searched as well as the label.
   */
  description?: string;
  /**
   * Right after the label on a MultiSelect row that has a `description`: an `InfoTip`
   * (`insideControl`) with the record's hover card. Using it never ticks the row.
   */
  labelAdornment?: React.ReactNode;
}

export interface SelectProps {
  label?: string;
  options: SelectOption[];
  value: string;
  onChange: (value: string) => void;
  placeholder?: string;
  helperText?: React.ReactNode;
  /**
   * Explanation in a tooltip on an info icon beside the label. For the sentence
   * a user only needs once — `helperText` is for what they need every time.
   */
  hint?: React.ReactNode;
  error?: string;
  required?: boolean;
  disabled?: boolean;
  size?: 'xs' | 'sm' | 'md';
  fullWidth?: boolean;
  id?: string;
  /**
   * Accessible name when there is no visible `label` — e.g. a field that sits under
   * a shared heading. Without it the combobox announces only its current value,
   * which says nothing about what it controls.
   */
  ariaLabel?: string;
  /**
   * Which side butts against a neighbouring element in an attached group (e.g. a
   * static caption segment to the field's left). That side loses its corner radius
   * and its border, so the pair reads as one control instead of two touching ones.
   */
  attached?: 'left' | 'right';
  /**
   * A search box at the top of the open list — for a long catalog (IGA attributes,
   * applications). The field itself is unchanged; typing only narrows the list, so the value
   * is still one of the options. A group with no matches drops its heading.
   */
  searchable?: boolean;
  /** Placeholder of the search box in the list. @default 'Search' */
  searchPlaceholder?: string;
  /**
   * What the list says when the search matches nothing, given the typed text.
   * @default (q) => `No matches for “${q}”`
   */
  emptyText?: (query: string) => string;
  /**
   * A create action pinned to the bottom of the open list — for when the option the user
   * wants does not exist yet ("Create custom attribute"). Always visible, out of the way of
   * picking. `href` may take the typed search text, to pre-fill the create form. With
   * `newTab`, it opens in a new tab (with the ↗ icon), so a half-done form behind the list
   * is not lost.
   */
  menuAction?: SelectMenuAction;
}

export interface SelectMenuAction {
  label: string;
  href: string | ((query: string) => string);
  /** Open in a new tab, marked with the open-in-new icon. @default false */
  newTab?: boolean;
}

/** Height of the action row pinned at the bottom of the list (1 + 40). */
const ACTION_ROW = 41;
/** A menu grows past its field to fit a long option, up to this width; past it, the label truncates. */
const MENU_MAX_WIDTH = 360;
/** A searchable list is for a long catalog: never narrower than this, so labels fit. */
const SEARCH_MENU_MIN_WIDTH = 320;

/** Height of the search row pinned at the top of a searchable list (8 + 32 + 8). */
const SEARCH_ROW = 48;

export function Select({
  label,
  options,
  value,
  onChange,
  placeholder,
  helperText,
  hint,
  error,
  required,
  disabled,
  size = 'sm',
  fullWidth = true,
  id,
  ariaLabel,
  attached,
  searchable = false,
  searchPlaceholder = 'Search',
  emptyText = (q) => `No matches for “${q}”`,
  menuAction,
}: SelectProps) {
  const [query, setQuery] = React.useState('');
  const q = query.trim().toLowerCase();
  // The chosen option stays in the list (hidden) when the search filters it out — MUI needs it
  // there to show the value.
  const visible = (o: SelectOption) =>
    !q ||
    o.label.toLowerCase().includes(q) ||
    (o.description ?? '').toLowerCase().includes(q) ||
    (o.group ?? '').toLowerCase().includes(q);
  const shown = searchable ? options.filter((o) => visible(o) || o.value === value) : options;
  const reactId = React.useId();
  const fieldId = id ?? reactId;
  const labelId = `${fieldId}-label`;
  const fieldRef = React.useRef<HTMLDivElement>(null);
  // The menu matches the field, so a long option ellipsizes instead of stretching the list.
  const [menuWidth, setMenuWidth] = React.useState<number>();
  React.useLayoutEffect(() => {
    const el = fieldRef.current;
    if (!el) return;
    const measure = () => setMenuWidth(el.offsetWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const grouped = options.some((o) => o.group);
  const r = 'var(--ds-radius-md)';
  const radius = attached === 'left' ? `0 ${r} ${r} 0` : attached === 'right' ? `${r} 0 0 ${r}` : r;

  return (
    <div className={fullWidth ? 'w-full' : 'inline-block'}>
      {label && (
        <label
          id={labelId}
          htmlFor={fieldId}
          className="mb-1.5 flex items-center gap-1.5 text-body-sm-strong text-text-primary"
        >
          <span>
            {label}
            {required && (
              <span aria-hidden className="text-danger">
                {' '}
                *
              </span>
            )}
          </span>
          {hint && (
            <Tooltip title={hint}>
              <span
                tabIndex={0}
                aria-label={typeof hint === 'string' ? hint : undefined}
                className="inline-flex shrink-0 text-icon-subtle"
              >
                <InfoOutlined sx={{ fontSize: 15 }} />
              </span>
            </Tooltip>
          )}
        </label>
      )}
      <TextField
        ref={fieldRef}
        id={fieldId}
        select
        variant="outlined"
        size={size === 'md' ? 'medium' : 'small'}
        required={required}
        disabled={disabled}
        error={Boolean(error)}
        helperText={error ? <FieldError>{error}</FieldError> : helperText}
        fullWidth={fullWidth}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        SelectProps={{
          // MUI builds the combobox's accessible name from labelId — this links
          // our external <label> so screen readers announce it.
          labelId: label ? labelId : undefined,
          // The rendered combobox is the SelectDisplay node, so the name has to go
          // there — `inputProps` would land on MUI's hidden input instead.
          SelectDisplayProps: ariaLabel ? { 'aria-label': ariaLabel } : undefined,
          displayEmpty: Boolean(placeholder),
          renderValue: placeholder
            ? (selected) => {
                if (!selected) return <span className="text-text-disabled">{placeholder}</span>;
                return options.find((o) => o.value === selected)?.label ?? String(selected);
              }
            : undefined,
          MenuProps: {
            // Searchable: the search box takes focus, not the selected row.
            autoFocus: !searchable,
            TransitionProps: { onExited: () => setQuery('') },
            // Eight sm-height rows, then scroll — a long catalog (IGA attributes)
            // must not grow to the viewport and cover the field that opened it.
            PaperProps: {
              className: 'ds-scroll',
              sx: {
                maxHeight: `calc(8 * ${controlHeight.sm} + ${spacing[2]}${searchable ? ` + ${SEARCH_ROW}px` : ''}${menuAction ? ` + ${ACTION_ROW}px` : ''})`,
                '& .MuiList-root': { ...(searchable ? { paddingTop: 0 } : {}), ...(menuAction ? { paddingBottom: 0 } : {}) },
                // At least the field's width; wider when an option needs it, so a long label
                // ("Last Approver's Manager") reads in full instead of ending in an ellipsis.
                ...(menuWidth
                  ? {
                      minWidth: searchable ? Math.max(menuWidth, SEARCH_MENU_MIN_WIDTH) : menuWidth,
                      width: 'max-content',
                      maxWidth: Math.max(menuWidth, searchable ? SEARCH_MENU_MIN_WIDTH : 0, MENU_MAX_WIDTH),
                    }
                  : {}),
                '& .MuiMenuItem-root': {
                  fontSize: typography.body.fontSize,
                  // Options under a heading sit one step in from it.
                  ...(grouped ? { paddingLeft: GROUPED_ITEM_INSET } : {}),
                },
              },
            },
          },
        }}
        sx={{
          '& .MuiInputBase-root': { borderRadius: radius, fontSize: typography.body.fontSize, backgroundColor: 'var(--ds-color-surface-default)' },
          ...(attached && {
            // Drop the shared edge — the neighbour already draws it, and two 1px
            // borders meeting would read as a 2px seam down the middle.
            '& .MuiOutlinedInput-notchedOutline': {
              [attached === 'left' ? 'borderLeftWidth' : 'borderRightWidth']: 0,
            },
          }),
          // Shared control-height scale (sm 36px / md 40px) — matches Button & Input.
          '& .MuiSelect-select': {
            paddingTop: size === 'xs' ? '6px' : size === 'sm' ? '8px' : '10px',
            paddingBottom: size === 'xs' ? '6px' : size === 'sm' ? '8px' : '10px',
          },
          '& .MuiFormHelperText-root': { marginLeft: 0, marginTop: '6px', fontSize: typography.caption.fontSize },
        }}
      >
        {searchable ? (
          // Pinned above the options; keys stay in the box so typing does not jump the list.
          <ListSubheader key="__search" className="!bg-surface" sx={{ px: spacing[2], py: spacing[2], lineHeight: 'normal', zIndex: 2 }}>
            <Input
              autoFocus
              size="xs"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              startAdornment={<SearchOutlined sx={{ fontSize: 16 }} className="text-icon-subtle" />}
              onKeyDown={(e) => {
                if (e.key === 'Escape') return;
                e.stopPropagation();
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  const list = (e.currentTarget as HTMLElement).closest('ul');
                  list?.querySelector<HTMLElement>('li[role="option"][tabindex]:not([aria-disabled="true"]):not([hidden])')?.focus();
                }
              }}
            />
          </ListSubheader>
        ) : null}
        {searchable && q && !options.some(visible) ? (
          <ListSubheader key="__empty" className="!bg-surface !text-body-sm !text-text-tertiary" sx={{ px: spacing[3], py: spacing[2], lineHeight: 'normal', position: 'static' }}>
            {emptyText(query.trim())}
          </ListSubheader>
        ) : null}
        {/* Flat children (MUI Select needs them flat): a heading wherever the group changes. */}
        {shown.flatMap((o, i) => {
          const hidden = searchable && !visible(o);
          const item = (
            <MenuItem key={o.value} value={o.value} disabled={o.disabled} hidden={hidden} sx={hidden ? { display: 'none' } : undefined}>
              {o.icon || o.description ? (
                // Rich row: the visual, then the label with its second line under it.
                <span className="flex min-w-0 flex-1 items-center gap-2.5 py-0.5">
                  {o.icon ? <span className="flex shrink-0">{o.icon}</span> : null}
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body-sm-medium text-text-primary">{o.label}</span>
                    {o.description ? (
                      <span className="block truncate text-caption text-text-secondary">{o.description}</span>
                    ) : null}
                  </span>
                </span>
              ) : o.title ? (
                <Tooltip title={o.title} placement="bottom" describeChild>
                  <span className="block min-w-0 flex-1 truncate">{o.label}</span>
                </Tooltip>
              ) : (
                <span className="block min-w-0 flex-1 truncate">{o.label}</span>
              )}
            </MenuItem>
          );
          const heading =
            !hidden && o.group && o.group !== shown.slice(0, i).filter((p) => !searchable || visible(p)).at(-1)?.group ? (
              <MenuGroupHeading key={`group:${o.group}`} first={i === 0 && !searchable} top={searchable ? SEARCH_ROW : 0}>
                {o.group}
              </MenuGroupHeading>
            ) : null;
          return heading ? [heading, item] : [item];
        })}
        {menuAction ? (
          // Pinned to the bottom: always there, never in the way of picking.
          <ListSubheader
            key="__action"
            className="!bg-surface"
            sx={{ position: 'sticky', bottom: 0, top: 'auto', zIndex: 2, p: 0, lineHeight: 'normal', borderTop: '1px solid var(--ds-color-border-default)' }}
          >
            <a
              href={typeof menuAction.href === 'function' ? menuAction.href(query.trim()) : menuAction.href}
              target={menuAction.newTab ? '_blank' : undefined}
              rel={menuAction.newTab ? 'noopener noreferrer' : undefined}
              onKeyDown={(e) => {
                if (e.key !== 'Escape' && e.key !== 'Tab') e.stopPropagation();
              }}
              className="flex h-10 items-center gap-2 px-3 text-body-sm-strong text-text-link hover:bg-surface-hover focus-visible:bg-surface-hover focus-visible:outline-none"
            >
              <AddOutlined sx={{ fontSize: 18 }} />
              <span className="min-w-0 flex-1 truncate">{menuAction.label}</span>
              {menuAction.newTab ? (
                <OpenInNewOutlined sx={{ fontSize: 16 }} aria-label="Opens in a new tab" className="text-icon-subtle" />
              ) : null}
            </a>
          </ListSubheader>
        ) : null}
      </TextField>
    </div>
  );
}

export default Select;
