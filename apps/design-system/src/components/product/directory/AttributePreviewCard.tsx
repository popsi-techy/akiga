'use client';

import * as React from 'react';
import { Card, CardLink, Drawer } from '@ds/components';
import { InfoRowGroup } from './DetailShell';

/** How many attributes an overview card shows before the rest move into the drawer. */
const PREVIEW_COUNT = 5;

/**
 * An overview card of attributes. The card shows the first five; when there are more, "Show All"
 * in the header opens a drawer with the whole list. Five or fewer stay on the card, with no link.
 */
export function AttributePreviewCard({
  title,
  icon,
  rows,
  className,
  drawerTitle,
  description,
  drawerIcon,
}: {
  title: string;
  /** Filled. Card headers never use an outlined glyph. */
  icon: React.ReactNode;
  rows: React.ReactNode[];
  className?: string;
  /** Drawer heading. The card title is too short once it is the only thing on the panel. */
  drawerTitle?: string;
  /** One line under the drawer heading, saying what the full list is. */
  description?: string;
  /** Outlined, for the drawer tile. The card keeps `icon`. */
  drawerIcon?: React.ReactNode;
}) {
  const [open, setOpen] = React.useState(false);
  const more = rows.length > PREVIEW_COUNT;

  return (
    <>
      <Card
        title={title}
        icon={icon}
        padding="none"
        className={className}
        action={more ? <CardLink label={title} count={rows.length} onClick={() => setOpen(true)} /> : undefined}
      >
        <InfoRowGroup>{rows.slice(0, PREVIEW_COUNT)}</InfoRowGroup>
      </Card>
      {more ? (
        <Drawer
          open={open}
          onClose={() => setOpen(false)}
          title={drawerTitle ?? title}
          subtitle={description ?? `All ${rows.length} attributes. The overview shows the first ${PREVIEW_COUNT}.`}
          icon={drawerIcon ?? icon}
        >
          <div className="overflow-hidden rounded-lg border border-border px-4">
            <InfoRowGroup>{rows}</InfoRowGroup>
          </div>
        </Drawer>
      ) : null}
    </>
  );
}
