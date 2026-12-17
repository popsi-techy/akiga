'use client';

import * as React from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import UnfoldMoreOutlined from '@mui/icons-material/UnfoldMoreOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import Divider from '@mui/material/Divider';
import Menu from '@mui/material/Menu';
import MenuItem from '@mui/material/MenuItem';
import { IconTile } from '@ds/components';
import { PERSONAS } from '@/lib/iga-navigation';
import { usePersona, type Persona } from '@/lib/persona';

/** The consoles people work in. The rest are tools of this prototype, kept under a line. */
const WORK: Persona[] = ['admin', 'reviewer', 'endUser'];

const ITEM_SX = {
  borderRadius: 'var(--ds-radius-md)',
  mx: 0.5,
  my: 0.25,
  py: 1,
  px: 1,
  gap: 1.25,
  '&.Mui-selected, &.Mui-selected:hover': { background: 'var(--ds-color-background-subtle)' },
};

/**
 * Which console this is, and the way to another: in the top bar, between notifications and the account (PDR-0014).
 *
 * It names the console rather than hiding it behind an icon, and stays when the sidebar is
 * collapsed. In the menu, the console you are in is the shaded row.
 */
export function ConsoleSwitcher() {
  const router = useRouter();
  const { persona, setPersona } = usePersona();
  const [anchor, setAnchor] = React.useState<HTMLElement | null>(null);
  const current = PERSONAS.find((p) => p.id === persona)!;

  const item = (id: Persona) => {
    const p = PERSONAS.find((x) => x.id === id)!;
    const active = id === persona;
    return (
      <MenuItem
        key={id}
        selected={active}
        aria-current={active ? 'true' : undefined}
        onClick={() => {
          setAnchor(null);
          if (active) return;
          setPersona(id);
          router.push(p.dashboardHref);
        }}
        sx={ITEM_SX}
      >
        <IconTile icon={<p.icon />} size="md" tone="neutral" />
        <span className="min-w-0 flex-1">
          <span className="block text-body-sm-strong text-text-primary">{p.label}</span>
          <span className="block whitespace-normal text-caption text-text-secondary">{p.description}</span>
        </span>
      </MenuItem>
    );
  };

  return (
    <>
      <button
        type="button"
        aria-label={`${current.label} Console. Switch Console`}
        aria-haspopup="menu"
        aria-expanded={Boolean(anchor)}
        onClick={(e) => setAnchor(e.currentTarget)}
        className={[
          'flex h-9 shrink-0 items-center gap-2 rounded-md border border-border pl-1 pr-2.5 transition-colors hover:bg-surface-hover',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle',
          anchor ? 'bg-surface-hover' : 'bg-surface',
        ].join(' ')}
      >
        <IconTile icon={<current.icon />} size="sm" tone="neutral" />
        <span className="text-body-sm-strong text-text-primary">{current.label}</span>
        <UnfoldMoreOutlined sx={{ fontSize: 18, color: 'var(--ds-color-icon-default)' }} />
      </button>
      <Menu
        anchorEl={anchor}
        open={Boolean(anchor)}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: 'bottom', horizontal: 'right' }}
        transformOrigin={{ vertical: 'top', horizontal: 'right' }}
        MenuListProps={{ 'aria-label': 'Switch Console', sx: { py: 0.5 } }}
        PaperProps={{ sx: { mt: 1, width: 340, borderRadius: 'var(--ds-radius-lg)', border: '1px solid var(--ds-color-border-default)', boxShadow: 'var(--ds-elevation-lg)' } }}
      >
        {WORK.map(item)}
        <Divider sx={{ borderColor: 'var(--ds-color-border-default)', '&&': { my: 0.5 } }} />
        {PERSONAS.filter((p) => !WORK.includes(p.id)).map((p) => item(p.id))}
        {/* Another app rather than a console: it leaves the product. */}
        <MenuItem component={Link} href="/" onClick={() => setAnchor(null)} sx={ITEM_SX}>
          <IconTile icon={<PaletteOutlined />} size="md" tone="neutral" />
          <span className="min-w-0 flex-1">
            <span className="block text-body-sm-strong text-text-primary">Design System</span>
            <span className="block whitespace-normal text-caption text-text-secondary">Components, patterns and foundations</span>
          </span>
        </MenuItem>
      </Menu>
    </>
  );
}
