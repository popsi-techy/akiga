'use client';

import { useSetBreadcrumbs } from '@/lib/breadcrumb';

/**
 * A UX research deck, shown full-bleed inside the console. The decks are self-contained HTML
 * files in `public/research/` (their own slides, styles and arrow-key navigation), so the page
 * only frames one: no page margin, no page scroll — the deck scales itself to the frame.
 */
export function ResearchDeck({ title, src }: { title: string; src: string }) {
  useSetBreadcrumbs([{ label: 'UX Research' }, { label: title }]);
  return (
    <div className="ds-bleed-x -my-6 h-[calc(100%+3rem)]">
      <iframe src={src} title={`${title} research deck`} className="block h-full w-full border-0" />
    </div>
  );
}
