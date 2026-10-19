'use client';

import * as React from 'react';

/**
 * Skeleton — a quiet placeholder block for content that is still loading.
 *
 * Shapes, not spinners: a page that draws its own outline while it loads tells the reader
 * where things will be, and does not jump when they arrive. A blank page reads as broken.
 * Compose real layouts from it (a title bar, a tab strip, cards) rather than one big block.
 */
export interface SkeletonProps {
  /** CSS width — a number is px. @default '100%' */
  width?: number | string;
  /** CSS height — a number is px. @default 16 */
  height?: number | string;
  /** Corner: text lines are `sm`, cards `lg`, avatars `full`. @default 'sm' */
  radius?: 'sm' | 'md' | 'lg' | 'full';
  className?: string;
}

const RADIUS = { sm: 'rounded-sm', md: 'rounded-md', lg: 'rounded-lg', full: 'rounded-full' } as const;

export function Skeleton({ width = '100%', height = 16, radius = 'sm', className = '' }: SkeletonProps) {
  return (
    <span
      aria-hidden
      className={`block animate-pulse motion-reduce:animate-none ${RADIUS[radius]} ${className}`}
      // The subtle border tone: visible on both the canvas and a white surface.
      style={{ width, height, background: 'var(--ds-color-border-subtle)' }}
    />
  );
}

export default Skeleton;
