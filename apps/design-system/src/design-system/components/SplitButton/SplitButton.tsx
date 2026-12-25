'use client';

import * as React from 'react';
import KeyboardArrowDownRounded from '@mui/icons-material/KeyboardArrowDownRounded';
import { Button, type ButtonSize } from '../Button/Button';
import { Menu, type MenuActionItem } from '../Menu/Menu';
import { Tooltip } from '../Tooltip/Tooltip';

/**
 * SplitButton — the action most people want, with its alternatives one click away.
 *
 * Two joined buttons: the label runs the main action straight away; the caret opens a menu of
 * the other actions of the same kind. Use it when one choice is the common case and the rest are
 * variants of it (Add Child, then Add Parent or Add Requirement). When no option is the default,
 * use a Button that opens a Menu instead, so the reader is not handed a guess.
 *
 * Why MUI was insufficient: ButtonGroup joins buttons but has no menu, and its divider is drawn
 * from MUI's palette rather than our tokens.
 */
export interface SplitButtonProps {
  label: string;
  onClick: () => void;
  startIcon?: React.ReactNode;
  /** The other actions, in the caret's menu. Groups and descriptions as on Menu. */
  items: MenuActionItem[];
  /** The caret's accessible name. @default `More ${label} options` */
  menuLabel?: string;
  /** @default 'primary' */
  variant?: 'primary' | 'secondary';
  /** @default 'sm' */
  size?: ButtonSize;
  disabled?: boolean;
  /** Only the main action is unavailable; the caret still opens the other actions. */
  actionDisabled?: boolean;
  /** Says what the main action does when the label alone could be mistaken for one in the menu. */
  tooltip?: string;
}

export function SplitButton({
  label,
  onClick,
  startIcon,
  items,
  menuLabel,
  variant = 'primary',
  size = 'sm',
  disabled = false,
  actionDisabled = false,
  tooltip,
}: SplitButtonProps) {
  const outlined = variant === 'secondary';
  const main = (
    <Button
      variant={variant}
      size={size}
      startIcon={startIcon}
      disabled={disabled || actionDisabled}
      onClick={onClick}
      sx={{ borderTopRightRadius: 0, borderBottomRightRadius: 0 }}
    >
      {label}
    </Button>
  );
  return (
    // A 1px gap between the two filled halves shows the surface as their divider; outlined halves
    // overlap by 1px instead so their shared edge is a single hairline.
    <div className={`inline-flex ${outlined ? '' : 'gap-px'}`}>
      {tooltip ? <Tooltip title={tooltip}>{main}</Tooltip> : main}
      <Menu
        ariaLabel={menuLabel ?? `More ${label} options`}
        items={items}
        trigger={
          <Button
            variant={variant}
            size={size}
            iconOnly
            disabled={disabled}
            aria-label={menuLabel ?? `More ${label} options`}
            sx={{ borderTopLeftRadius: 0, borderBottomLeftRadius: 0, ...(outlined ? { marginLeft: '-1px' } : {}) }}
          >
            <KeyboardArrowDownRounded sx={{ fontSize: 18 }} />
          </Button>
        }
      />
    </div>
  );
}

export default SplitButton;
