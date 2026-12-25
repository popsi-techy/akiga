'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import ExpandMoreOutlined from '@mui/icons-material/ExpandMoreOutlined';
import PaletteOutlined from '@mui/icons-material/PaletteOutlined';
import { IconTile, Menu, type MenuActionItem, Pressable } from '@ds/components';
import { PERSONAS } from '@/lib/iga-navigation';
import { usePersona, type Persona } from '@/lib/persona';

/** The consoles people work in. The rest are tools of this prototype, kept under a line. */
const WORK: Persona[] = ['admin', 'reviewer', 'endUser'];

/**
 * Which console this is, and the way to another: in the top bar, between notifications and the account (PDR-0014).
 *
 * It names the console rather than hiding it behind an icon, and stays when the sidebar is
 * collapsed. In the menu, the console you are in is the shaded row.
 */
export function ConsoleSwitcher() {
  const router = useRouter();
  const { persona, setPersona } = usePersona();
  const current = PERSONAS.find((p) => p.id === persona)!;

  const item = (id: Persona, divider = false): MenuActionItem => {
    const p = PERSONAS.find((x) => x.id === id)!;
    return {
      label: p.label,
      description: p.description,
      icon: <IconTile icon={<p.icon />} size="md" tone="neutral" />,
      selected: id === persona,
      divider,
      onClick: () => {
        if (id === persona) return;
        setPersona(id);
        router.push(p.dashboardHref);
      },
    };
  };

  return (
    <Menu
      ariaLabel="Switch Console"
      detailed
      width={340}
      offset={2}
      items={[
        ...WORK.map((id, i) => item(id, i === WORK.length - 1)),
        ...PERSONAS.filter((p) => !WORK.includes(p.id)).map((p) => item(p.id)),
        // Another app rather than a console: it leaves the product.
        {
          label: 'Design System',
          description: 'Components, patterns and foundations',
          icon: <IconTile icon={<PaletteOutlined />} size="md" tone="neutral" />,
          href: '/',
        },
      ]}
      trigger={
        <Pressable
          look="card"
          aria-label={`${current.label} Console. Switch Console`}
          className="flex h-9 shrink-0 items-center gap-2 pl-1 pr-2.5"
        >
          <IconTile icon={<current.icon />} size="sm" tone="neutral" />
          <span className="text-body-medium text-text-primary">{current.label}</span>
          <ExpandMoreOutlined sx={{ fontSize: 18, color: 'var(--ds-color-icon-default)' }} />
        </Pressable>
      }
    />
  );
}
