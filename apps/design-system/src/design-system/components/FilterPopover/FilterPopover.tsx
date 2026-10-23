'use client';

import * as React from 'react';
import Popover from '@mui/material/Popover';
import { Button } from '../Button/Button';
import { FilterButton } from '../FilterButton/FilterButton';
import {
  FilterPanel,
  countFilterSelection,
  type FilterGroup,
  type FilterSelection,
} from '../FilterDrawer/FilterDrawer';

/**
 * FilterPopover — FilterDrawer, minimized: the same {@link FilterPanel} (categories
 * rail, Reset All / Reset, search, the selectable option table) at `compact` density,
 * anchored under its FilterButton instead of sliding in from the edge.
 *
 * For a filter that sits inside another surface — a drawer, a panel — where a second
 * drawer would stack on the first. Same contract as FilterDrawer: staged until Apply,
 * Cancel discards, and the button's count is the applied selection.
 *
 * Why MUI was insufficient: Popover is the shell only; the body, footer and staging are
 * the filter's.
 */
export interface FilterPopoverProps {
  groups: FilterGroup[];
  /** Applied selection. The popover stages its own copy until Apply. */
  value: FilterSelection;
  onApply: (next: FilterSelection) => void;
  /** Button label. @default 'Filter' */
  label?: string;
  /** @default 560 */
  width?: number;
  /** Height of the panes, above the footer. @default 360 */
  height?: number;
}

export function FilterPopover({ groups, value, onApply, label, width = 560, height = 360 }: FilterPopoverProps) {
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const [staged, setStaged] = React.useState<FilterSelection>(value);
  const close = () => setAnchor(null);

  return (
    <>
      {/* FilterButton takes no ref, so its wrapper is the anchor. */}
      <span
        className="inline-flex"
        onClickCapture={(e) => {
          setStaged(value);
          setAnchor(e.currentTarget as HTMLElement);
        }}
      >
        <FilterButton label={label} count={countFilterSelection(value)} onClick={() => undefined} />
      </span>
      <Popover
        open={Boolean(anchor)}
        anchorEl={anchor}
        onClose={close}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        slotProps={{
          paper: {
            sx: {
              marginTop: '6px',
              width,
              maxWidth: 'calc(100vw - 32px)',
              borderRadius: 'var(--ds-radius-lg)',
              border: '1px solid var(--ds-color-border-default)',
              boxShadow: 'var(--ds-elevation-md)',
              outline: 'none',
              overflow: 'hidden',
            },
          },
        }}
      >
        <div style={{ height }}>
          {/* Mounted per open (the Popover unmounts when closed), so each open starts fresh. */}
          <FilterPanel groups={groups} staged={staged} onStage={setStaged} density="compact" autoFocusSearch />
        </div>
        <div className="flex items-center justify-end gap-2 border-t border-border px-4 py-3">
          <Button variant="secondary" size="sm" onClick={close}>
            Cancel
          </Button>
          <Button
            size="sm"
            onClick={() => {
              onApply(staged);
              close();
            }}
          >
            Apply Filter
          </Button>
        </div>
      </Popover>
    </>
  );
}

export default FilterPopover;
