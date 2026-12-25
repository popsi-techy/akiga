'use client';

import * as React from 'react';
import { typography } from '../../tokens/tokens';
import MuiMenu from '@mui/material/Menu';
import MuiMenuItem from '@mui/material/MenuItem';
import ListItemIcon from '@mui/material/ListItemIcon';
import Divider from '@mui/material/Divider';
import MoreVertIcon from '@mui/icons-material/MoreVert';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import Link from 'next/link';
import { IconButton } from '../IconButton/IconButton';
import { Input } from '../Input/Input';
import { MenuGroupHeading, GROUPED_ITEM_INSET } from './MenuGroupHeading';

/**
 * Menu — a dropdown action menu, extended from MUI Menu. Defaults to a ⋮ icon
 * button trigger (the product's row-actions pattern); pass a custom `trigger`
 * otherwise. Danger items render in the danger color. Stops click propagation so
 * it works inside clickable table rows.
 *
 * `searchable` puts a search field above the list, for a long pick-one list (languages, time
 * zones) where scrolling to find an entry is the slow part. Matches the label, the description
 * and any `keywords`; group headings stay with the items that match.
 */
export interface MenuActionItem {
  label: string;
  icon?: React.ReactNode;
  onClick?: () => void;
  /** Makes the item a link, for one that leaves for another page. */
  href?: string;
  danger?: boolean;
  disabled?: boolean;
  /** Render a divider after this item. */
  divider?: boolean;
  /**
   * A second, quieter line under the label: what the choice does, when the label alone leaves
   * the reader guessing (Reset to Default — "Restore the original layout").
   */
  description?: string;
  /**
   * Mark this item as the one currently in force — for a menu of mutually
   * exclusive choices, such as the sections a tab strip could not fit. Setting
   * it on any item turns the whole list into a radio group, so a screen reader
   * announces the choice as well as showing it.
   */
  selected?: boolean;
  /**
   * Heading of the group this item belongs to. Consecutive items with the same group sit under
   * one `MenuGroupHeading`, indented a step in from it.
   */
  group?: string;
  /**
   * Extra words a search should match, never shown — another name for the item, a code
   * (Deutsch — `German de`). Only read when the menu is `searchable`.
   */
  keywords?: string;
}

/**
 * What the menu belongs to, above its items. Not an item: the static tells MUI's list to skip it,
 * so opening the menu focuses the first action.
 */
function MenuHeader({ children }: { children: React.ReactNode }) {
  return (
    <li role="presentation" className="mb-1 border-b border-border px-4 pb-2.5 pt-1.5">
      {children}
    </li>
  );
}
MenuHeader.muiSkipListHighlight = true;

export interface MenuProps {
  items: MenuActionItem[];
  /** Custom trigger element; defaults to a ⋮ icon button. */
  trigger?: React.ReactElement;
  ariaLabel?: string;
  /**
   * Extra space between the trigger and the list, in spacing steps.
   * Use when the list would cover nearby chrome — a floating dock, a toolbar.
   */
  offset?: 1 | 2 | 3 | 4 | 5 | 6;
  /**
   * Where the list sits against the trigger. `center` for a trigger as wide as its area, whose
   * label is in the middle (an insert line); `start` for one that looks like a field. @default 'end'
   */
  align?: 'start' | 'end' | 'center';
  /**
   * Put a search field above the list. For long lists only: under about seven items the
   * whole list is already in view and the field is one more thing to read.
   */
  searchable?: boolean;
  /** Placeholder for the search field. @default 'Search' */
  searchPlaceholder?: string;
  /** Read-only content above the items, over a divider: whose menu it is (the account's name and email). */
  header?: React.ReactNode;
  /** Fixed width in px. By default the list fits its longest item. */
  width?: number;
  /**
   * Rows for a choice worth describing: an IconTile, a strong label and its description, on an inset
   * row. The chosen row is a neutral grey rather than the selected orange, since it says where you
   * are, not what you picked (the console switcher).
   */
  detailed?: boolean;
}

const DETAILED_ITEM_SX = {
  borderRadius: 'var(--ds-radius-md)',
  mx: 0.5,
  my: 0.25,
  py: 1,
  px: 1,
  // A 36px IconTile and a 10px gap; MUI's MenuItem sets this width itself, so it is set from here.
  '& .MuiListItemIcon-root': { minWidth: 46 },
  '&.Mui-selected, &.Mui-selected:hover': { backgroundColor: 'var(--ds-color-background-subtle)' },
};

export function Menu({
  items: allItems,
  trigger,
  ariaLabel = 'Actions',
  offset,
  align = 'end',
  searchable = false,
  searchPlaceholder = 'Search',
  header,
  width,
  detailed = false,
}: MenuProps) {
  const [anchorEl, setAnchorEl] = React.useState<null | HTMLElement>(null);
  const open = Boolean(anchorEl);
  const [query, setQuery] = React.useState('');

  const q = query.trim().toLowerCase();
  const items =
    searchable && q
      ? allItems.filter((i) =>
          [i.label, i.description, i.keywords].some((t) => t?.toLowerCase().includes(q)),
        )
      : allItems;

  const openMenu = (e: React.MouseEvent<HTMLElement>) => {
    e.stopPropagation();
    setAnchorEl(e.currentTarget);
  };
  const close = () => {
    setAnchorEl(null);
    setQuery('');
  };

  // `aria-haspopup`/`aria-expanded` go on the trigger, not the menu: without
  // them a screen reader announces a plain button and gives no warning that
  // activating it opens a list, or any way to tell that the list is already
  // open. Cloned onto a custom trigger too, so a caller cannot forget them.
  const popupProps = { 'aria-haspopup': 'menu', 'aria-expanded': open } as const;

  /** A list where one item is in force, rather than a list of actions. */
  const choosing = allItems.some((i) => i.selected !== undefined);

  const triggerEl = trigger ? (
    React.cloneElement(trigger, { onClick: openMenu, ...popupProps } as Partial<unknown>)
  ) : (
    <IconButton label={ariaLabel} icon={<MoreVertIcon />} tooltip={false} onClick={openMenu} {...popupProps} />
  );

  const horizontal = align === 'center' ? 'center' : align === 'start' ? 'left' : 'right';

  return (
    <>
      {triggerEl}
      <MuiMenu
        anchorEl={anchorEl}
        open={open}
        onClose={close}
        onClick={(e) => e.stopPropagation()}
        // With a search field the field takes focus, so typing filters at once.
        disableAutoFocusItem={searchable}
        anchorOrigin={{ vertical: 'bottom', horizontal }}
        transformOrigin={{ vertical: 'top', horizontal }}
        MenuListProps={{ 'aria-label': ariaLabel }}
        PaperProps={{
          sx: {
            minWidth: 190,
            marginTop: offset != null ? `var(--ds-space-${offset})` : undefined,
            borderRadius: 'var(--ds-radius-md)',
            border: '1px solid var(--ds-color-border-default)',
            boxShadow: 'var(--ds-elevation-lg)',
            '& .MuiList-root': { paddingY: searchable ? 0 : '4px' },
            ...(searchable ? { width: 280, maxHeight: 400 } : {}),
            ...(width ? { width } : {}),
          },
        }}
      >
        {header ? <MenuHeader>{header}</MenuHeader> : null}
        {searchable && (
          // Sticky so it stays in reach while the list scrolls. Keys are kept from the list,
          // or MUI's type-ahead would steal each letter; Arrow Down steps into the list.
          <div
            className="sticky top-0 z-10 border-b border-border bg-surface p-2"
            onKeyDown={(e) => {
              if (e.key === 'Escape' || e.key === 'Tab') return;
              e.stopPropagation();
              if (e.key === 'ArrowDown') {
                e.preventDefault();
                const first = e.currentTarget
                  .closest('[role="menu"]')
                  ?.querySelector<HTMLElement>('[role^="menuitem"]:not([aria-disabled="true"])');
                first?.focus();
              }
            }}
          >
            <Input
              size="sm"
              autoFocus
              aria-label={searchPlaceholder}
              placeholder={searchPlaceholder}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              startAdornment={<SearchOutlined sx={{ fontSize: 18, color: 'var(--ds-color-icon-subtle)' }} />}
            />
          </div>
        )}
        {searchable && items.length === 0 && (
          <p className="px-4 py-3 text-body-sm text-text-secondary">No matches for “{query.trim()}”.</p>
        )}
        {searchable && items.length > 0 && <div aria-hidden className="h-1" />}
        {items.flatMap((item, i) => {
          const heading =
            item.group && item.group !== items[i - 1]?.group ? (
              <MenuGroupHeading key={`h-${i}`} first={i === 0} sticky={false}>
                {item.group}
              </MenuGroupHeading>
            ) : null;
          const el = (
            <MuiMenuItem
              key={`i-${i}`}
              disabled={item.disabled}
              selected={item.selected}
              // A radio only when the caller has said which one is chosen;
              // otherwise these are plain actions and claiming otherwise would
              // have a screen reader announce "not checked" on every one.
              // A link is somewhere to go, not one of the choices.
              role={choosing && !item.href ? 'menuitemradio' : 'menuitem'}
              aria-checked={choosing && !item.href ? Boolean(item.selected) : undefined}
              {...(item.href ? { component: Link, href: item.href } : {})}
              onClick={() => {
                item.onClick?.();
                close();
              }}
              sx={{
                fontSize: typography.bodySm.fontSize,
                paddingY: '7px',
                paddingLeft: item.group ? GROUPED_ITEM_INSET : undefined,
                color: item.danger ? 'var(--ds-color-status-danger-fg)' : 'var(--ds-color-text-primary)',
                '&:hover': {
                  backgroundColor: item.danger
                    ? 'var(--ds-color-status-danger-subtle)'
                    : 'var(--ds-color-surface-hover)',
                },
                // The chosen row keeps the primary text colour: brand orange on the selected
                // wash is 3.3:1, under the 4.5:1 body text needs. The wash marks the choice, with
                // no check mark; the trigger should name the current choice too, so it is not
                // told by colour alone.
                '&.Mui-selected': {
                  backgroundColor: 'var(--ds-color-surface-selected)',
                  '&:hover': { backgroundColor: 'var(--ds-color-surface-selectedHover)' },
                },
                ...(detailed ? DETAILED_ITEM_SX : {}),
              }}
            >
              {item.icon && (
                <ListItemIcon sx={{ minWidth: 30, color: 'inherit' }}>{item.icon}</ListItemIcon>
              )}
              {item.description ? (
                <span className="flex min-w-0 flex-col items-start gap-px whitespace-normal">
                  <span className={detailed ? 'text-body-sm-strong' : 'text-body-sm-medium'}>{item.label}</span>
                  <span className="text-caption text-text-secondary">{item.description}</span>
                </span>
              ) : (
                item.label
              )}
            </MuiMenuItem>
          );
          const head = heading ? [heading] : [];
          return item.divider ? [...head, el, <Divider key={`d-${i}`} sx={{ my: '4px' }} />] : [...head, el];
        })}
      </MuiMenu>
    </>
  );
}

export default Menu;
