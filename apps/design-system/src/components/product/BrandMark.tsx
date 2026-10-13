'use client';

import * as React from 'react';
import { BRANDING_EVENT, DEFAULT_BRANDING, getBranding, type Branding } from '@/data/branding';

/** The tenant's branding, kept current when Settings saves a change. */
export function useBranding(): Branding {
  // Default on the server and first paint; the stored branding after mount.
  const [branding, setBranding] = React.useState<Branding>(DEFAULT_BRANDING);
  React.useEffect(() => {
    const read = () => setBranding(getBranding());
    read();
    window.addEventListener(BRANDING_EVENT, read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener(BRANDING_EVENT, read);
      window.removeEventListener('storage', read);
    };
  }, []);
  return branding;
}

/** The 32px square: an uploaded image, or the letters on the brand fill. */
export function Monogram({ branding, size = 32 }: { branding: Branding; size?: number }) {
  const { monogram } = branding;
  if (monogram.mode === 'image' && monogram.image) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={monogram.image}
        alt=""
        width={size}
        height={size}
        // contain, not cover: the monogram is not square, and cropping it cuts the mark.
        className="shrink-0 rounded-md object-contain"
        style={{ width: size, height: size }}
      />
    );
  }
  return (
    <span
      className="flex shrink-0 items-center justify-center rounded-md bg-brand text-h5 text-brand-on"
      style={{ width: size, height: size, fontSize: monogram.letter.length > 1 ? 13 : undefined }}
    >
      {monogram.letter || 'I'}
    </span>
  );
}

/**
 * The navigation's brand: the logo when there is one and the sidebar is open, otherwise the
 * monogram — with the product name beside it when the sidebar is open.
 */
export function BrandMark({ branding, collapsed }: { branding: Branding; collapsed: boolean }) {
  if (!collapsed && branding.logo) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={branding.logo}
        alt={branding.productName || 'Logo'}
        className="block max-h-8 max-w-[180px] object-contain object-left"
      />
    );
  }
  return (
    <>
      <Monogram branding={branding} />
      {!collapsed && <span className="truncate text-h5 text-white">{branding.productName || 'IGA'}</span>}
    </>
  );
}
