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
  /** Original file name of an uploaded logo. Absent for the built-in mark. */
  logoName?: string | null;
  /** Size of an uploaded logo, in bytes. */
  logoBytes?: number | null;
  /** Square mark for the collapsed navigation. Image only. */
  monogram: {
    mode: 'image';
    letter: string;
    image: string | null;
    fileName?: string | null;
    fileBytes?: number | null;
    color?: string | null;
    ink?: string | null;
  };
  /** Browser-tab icon, as a data URL or path; null falls back to the default. */
  favicon: string | null;
  /** Original file name of an uploaded favicon. Absent when it still follows the monogram. */
  faviconName?: string | null;
  /** Size of an uploaded favicon, in bytes. */
  faviconBytes?: number | null;
  /**
   * When true, the tab icon is the monogram. A separate favicon upload turns it off
   * and keeps that upload in `favicon`.
   */
  faviconUsesMonogram: boolean;
}

/**
 * The product's own marks, served from `public/brand/`: the miniOrange wordmark (the
 * white-text variant, for the dark sidebar) and the orange "o" monogram. A tenant's
 * uploads replace them; Restore defaults brings these back.
 */
export const DEFAULT_LOGO_SRC = '/brand/logo-on-dark.svg';
export const DEFAULT_MONOGRAM_SRC = '/brand/monogram.svg';
/** The monogram doubles as the default favicon — it is already a square mark. */
export const DEFAULT_FAVICON_SRC = '/brand/monogram.svg';

export const DEFAULT_BRANDING: Branding = {
  productName: 'miniOrange',
  logo: DEFAULT_LOGO_SRC,
  monogram: { mode: 'image', letter: '', image: DEFAULT_MONOGRAM_SRC, color: null, ink: null },
  favicon: DEFAULT_FAVICON_SRC,
  faviconUsesMonogram: true,
};

/** Largest image accepted, in bytes. */
export const BRANDING_MAX_BYTES = 512 * 1024;
export const BRANDING_IMAGE_TYPES = ['image/png', 'image/svg+xml', 'image/jpeg', 'image/webp'];
/** A favicon may also be an .ico. */
export const FAVICON_IMAGE_TYPES = [...BRANDING_IMAGE_TYPES, 'image/x-icon', 'image/vnd.microsoft.icon'];

export const BRANDING_EVENT = 'iga:branding-changed';
const STORE_KEY = 'iga.branding.v1';
const hasWindow = () => typeof window !== 'undefined';

/**
 * Whether a saved logo is the miniOrange wordmark drawn for light backgrounds. Its grey letters
 * barely show on the dark navigation, and browsers that saved it before keep it, so it is read
 * back as the white one.
 */
function isLightBackgroundWordmark(logo: string | null | undefined): boolean {
  if (!logo) return false;
  if (logo === '/brand/logo-primary.svg') return true;
  const [head, body = ''] = [logo.slice(0, logo.indexOf(',')), logo.slice(logo.indexOf(',') + 1)];
  if (!head.startsWith('data:image/svg+xml')) return false;
  try {
    const svg = (head.includes(';base64') ? atob(body) : decodeURIComponent(body)).toUpperCase();
    // The wordmark's own grey, orange and leaf green together: no other mark has all three.
    return ['#5F6062', '#F7934D', '#9BCE7A'].every((c) => svg.includes(c));
  } catch {
    return false;
  }
}

export function getBranding(): Branding {
  if (!hasWindow()) return DEFAULT_BRANDING;
  try {
    const raw = window.localStorage.getItem(STORE_KEY);
    if (!raw) return DEFAULT_BRANDING;
    const parsed = JSON.parse(raw) as Partial<Branding>;
    const monogram = {
      ...DEFAULT_BRANDING.monogram,
      ...(parsed.monogram ?? {}),
      mode: 'image' as const,
      image: parsed.monogram?.image || DEFAULT_MONOGRAM_SRC,
    };
    // Older saves have no flag. Treat a favicon that already is the monogram as linked.
    const faviconUsesMonogram =
      typeof parsed.faviconUsesMonogram === 'boolean'
        ? parsed.faviconUsesMonogram
        : parsed.favicon == null ||
          parsed.favicon === DEFAULT_FAVICON_SRC ||
          parsed.favicon === monogram.image;
    return {
      ...DEFAULT_BRANDING,
      ...parsed,
      ...(isLightBackgroundWordmark(parsed.logo) && { logo: DEFAULT_LOGO_SRC, logoName: undefined, logoBytes: undefined }),
      monogram,
      faviconUsesMonogram,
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

/** The tab icon to show: the monogram while that switch is on, otherwise the favicon upload. */
export function faviconSrc(branding: Branding): string {
  if (!branding.faviconUsesMonogram) return branding.favicon ?? DEFAULT_FAVICON_SRC;
  return branding.monogram.image || DEFAULT_MONOGRAM_SRC;
}

/** The name to show for a mark: the uploaded file name, otherwise the file in the path. */
export function assetFileName(src: string | null, name?: string | null): string | null {
  if (!src) return null;
  if (name) return name;
  if (src.startsWith('data:')) return 'Uploaded image';
  const base = src.split('/').pop() || '';
  try {
    return decodeURIComponent(base) || null;
  } catch {
    return base || null;
  }
}

/** Point the document's tab icon at the branding favicon (or the default). */
export function applyFavicon(src: string | null) {
  if (!hasWindow()) return;
  const href = src ?? DEFAULT_FAVICON_SRC;
  let link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (!link) {
    link = document.createElement('link');
    link.rel = 'icon';
    document.head.appendChild(link);
  }
  if (link.href !== href) link.href = href;
}
