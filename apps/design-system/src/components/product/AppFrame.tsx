'use client';

import { useSidebar } from '@/lib/sidebar';

/**
 * The content frame to the right of the navigation rail. Its left margin tracks
 * the rail's collapsed width so the two never overlap, animating in step.
 */
export default function AppFrame({ children }: { children: React.ReactNode }) {
  const { collapsed } = useSidebar();
  return (
    <div
      className={[
        'flex h-screen flex-col bg-canvas transition-[margin] duration-300 ease-[cubic-bezier(.32,.72,0,1)] motion-reduce:transition-none',
        collapsed ? 'ml-[72px]' : 'ml-[240px]',
      ].join(' ')}
      // DataTable's bulk bar is `position: fixed`; this inset keeps it in the
      // content column so it never paints over the rail.
      style={{
        ['--ds-shell-content-inset' as string]: collapsed ? '72px' : '240px',
        // Content caps at 1600px, centered: the gutter grows past 32px only on wide screens.
        ['--ds-page-gutter' as string]: `max(2rem, calc((100vw - ${collapsed ? '72px' : '240px'} - 1600px) / 2))`,
      }}
    >
      {children}
    </div>
  );
}
