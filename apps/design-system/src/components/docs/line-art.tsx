import * as React from 'react';

/*
 * Line art for the Design System docs site (ADR-0084): thin isometric strokes, no fills.
 * Every stroke is `currentColor`, so a colour comes from a token class on the parent
 * (text-border, text-text-primary, text-brand). Brand orange is one accent per drawing.
 */

/** The akiga mark: a one-stroke wireframe cube with a brand dot on its top vertex. */
export function DocsLogo({ size = 20 }: { size?: number }) {
  // The akiga mark, a "facet": nested diamonds on two axes, like a compass or a vault, drawn as a
  // single monoline glyph of straight strokes in the manner of Perplexity's mark.
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <path
        className="text-icon"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinejoin="miter"
        d="M12 2 22 12 12 22 2 12zM12 7l5 5-5 5-5-5zM12 2v5M12 17v5M2 12h5M17 12h5"
      />
    </svg>
  );
}

/** Home hero: tokens, components and the product as three stacked wireframe planes. */
export function IsoStack({ className = '' }: { className?: string }) {
  return (
    <svg viewBox="0 0 300 262" fill="none" aria-hidden="true" className={className}>
      <g className="text-border" stroke="currentColor" strokeWidth=".75">
        <polygon points="150,150 250,200 150,250 50,200" />
        <path
          className="text-border-subtle"
          d="M75 187.5 175 237.5M100 175 200 225M125 162.5 225 212.5M75 212.5 175 162.5M100 225 200 175M125 237.5 225 187.5"
        />
      </g>
      <g className="text-border-strong" stroke="currentColor" strokeWidth=".75">
        <polygon points="150,90 250,140 150,190 50,140" />
        <polygon points="120,130 140,140 120,150 100,140" />
        <polygon points="165,118 185,128 165,138 145,128" />
        <polygon points="175,142 195,152 175,162 155,152" />
        <path d="M100 140v-8l20-10 20 10v8M120 122v8" />
        <path strokeDasharray="2 3" d="M50 80v120M250 80v120M150 130v120" />
      </g>
      <polygon className="text-text-primary" stroke="currentColor" strokeWidth=".9" points="150,30 250,80 150,130 50,80" />
      <g className="text-brand" stroke="currentColor">
        <polygon points="150,50 210,80 150,110 90,80" />
        <path strokeWidth=".75" opacity=".5" d="M110 70 170 100M130 60 190 90" />
      </g>
      <g className="text-text-primary" stroke="currentColor" strokeWidth=".9">
        <circle className="fill-surface" cx="50" cy="80" r="2.5" />
        <circle className="fill-surface" cx="250" cy="80" r="2.5" />
        <circle className="fill-surface" cx="150" cy="130" r="2.5" />
      </g>
      <circle className="text-brand" cx="150" cy="30" r="3" fill="currentColor" />
    </svg>
  );
}

/** Small marks for the home page's three doors. */
export function IsoMark({ kind }: { kind: 'foundations' | 'components' | 'patterns' }) {
  return (
    <svg width="44" height="44" viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <g className="text-text-primary" stroke="currentColor" strokeWidth=".9" strokeLinejoin="round">
        {kind === 'foundations' && (
          <>
            <path d="M22 26 38 34 22 42 6 34z" className="text-border-strong" />
            <path d="M22 18 38 26 22 34 6 26z" className="text-border-strong" />
            <path d="M22 10 38 18 22 26 6 18z" />
          </>
        )}
        {kind === 'components' && (
          <>
            <path d="M22 6 36 13v16L22 36 8 29V13z" />
            <path d="M8 13l14 7 14-7M22 20v16" />
          </>
        )}
        {kind === 'patterns' && (
          <>
            <path d="M15 10 25 15 15 20 5 15z" />
            <path d="M29 17 39 22 29 27 19 22z" />
            <path d="M15 24 25 29 15 34 5 29z" className="text-border-strong" />
            <path d="M25 15 29 17M19 22l-4 2" strokeDasharray="1.5 2" />
          </>
        )}
      </g>
      <circle
        className="text-brand"
        fill="currentColor"
        r="1.8"
        cx={kind === 'foundations' ? 22 : kind === 'components' ? 22 : 29}
        cy={kind === 'foundations' ? 10 : kind === 'components' ? 6 : 17}
      />
    </svg>
  );
}

/** A faint isometric grid laid behind a live preview: the drafting table it sits on. */
export function IsoGrid() {
  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-0 h-full w-full text-border-subtle"
      preserveAspectRatio="none"
    >
      <defs>
        <pattern id="ds-iso-grid" width="40" height="23.09" patternUnits="userSpaceOnUse">
          <path d="M0 0 40 23.09M40 0 0 23.09" stroke="currentColor" strokeWidth=".75" fill="none" />
        </pattern>
      </defs>
      <rect width="100%" height="100%" fill="url(#ds-iso-grid)" />
    </svg>
  );
}
