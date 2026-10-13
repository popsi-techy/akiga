/**
 * Branding — the tenant's logo, monogram and product name, as the navigation shows them.
 *
 * The logo is the wide mark on the expanded sidebar; the monogram is the square that stands
 * in for it when the sidebar is collapsed (and beside the product name when there is no
 * logo). Images are kept as data URLs, so they are capped in size: this is localStorage,
 * and a real deployment would upload them to storage instead.
 *
 * Saving dispatches `BRANDING_EVENT`, so the sidebar updates without a reload.
 */

export interface Branding {
  /** Shown beside the monogram when there is no logo. */
  productName: string;
  /** Wide logo for the expanded sidebar, as a data URL; null for the default. */
  logo: string | null;
  monogram: { mode: 'letter' | 'image'; letter: string; image: string | null };
}

/**
 * The product's own marks, served from `public/brand/`: the miniOrange wordmark (the
 * white-text variant, for the dark sidebar) and the orange "o" monogram. A tenant's
 * uploads replace them; Restore defaults brings these back.
 */
export const DEFAULT_LOGO_SRC = '/brand/logo-on-dark.svg';
export const DEFAULT_MONOGRAM_SRC = '/brand/monogram.svg';

export const DEFAULT_BRANDING: Branding = {
  productName: 'IGA',
  logo: DEFAULT_LOGO_SRC,
  monogram: { mode: 'image', letter: 'I', image: DEFAULT_MONOGRAM_SRC },
};

/** Largest image accepted, in bytes. */
export const BRANDING_MAX_BYTES = 512 * 1024;
export const BRANDING_IMAGE_TYPES = ['image/png', 'image/svg+xml', 'image/jpeg', 'image/webp'];

export const BRANDING_EVENT = 'iga:branding-changed';
const STORE_KEY = 'iga.branding.v1';
const hasWindow = () => typeof window !== 'undefined';

export function getBranding(): Branding {
  if (!hasWindow()) return DEFAULT_BRANDING;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return DEFAULT_BRANDING;
    const parsed = JSON.parse(raw) as Partial<Branding>;
    return {
      ...DEFAULT_BRANDING,
      ...parsed,
      monogram: { ...DEFAULT_BRANDING.monogram, ...(parsed.monogram ?? {}) },
    };
  } catch {
    return DEFAULT_BRANDING;
  }
}

export function saveBranding(next: Branding): Branding {
  if (hasWindow()) {
    window.localStorage.setItem(STORE_KEY, JSON.stringify(next));
    window.dispatchEvent(new Event(BRANDING_EVENT));
  }
  return next;
}

/** One or two characters, upper-cased — what fits a 32px square. */
export const normalizeMonogramLetter = (v: string) => v.replace(/\s+/g, '').slice(0, 2).toUpperCase();
