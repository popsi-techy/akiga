/**
 * Primitive color palettes — the raw, brand-derived values.
 * Source: miniOrange light-theme palette provided by the product owner.
 * These are PRIMITIVES. Never consume them directly in components — use the
 * semantic tokens in `tokens.ts`, which map these to roles (text, surface, brand, status…).
 */

export const palette = {
  white: '#FFFFFF',
  black: '#000000',

  /** Product navigation bar background (dark slate). */
  sidebar: '#1E2C38',

  /** Blue — informational & links. */
  blue: {
    25: '#FAFCFF', // wash — half a step under 50, for long-form notes that tint a whole block
    50: '#F5FAFE',
    100: '#E1E5ED',
    200: '#E8F3FD',
    300: '#E3F2FD',
    400: '#CFE5FC',
    500: '#90CAF9',
    600: '#64B5F6',
    700: '#42A5F5',
    800: '#1976D2', // info solid / fill — carries white text, so AA is the chip's job
    // Link TEXT. One step down from 800 because #1976D2 is 4.60:1 on white but only
    // 4.40:1 on `subtle`, and a text-only control is the standard secondary action
    // here — it lands in tinted panels as often as on a card. 900 would pass at
    // 8.6:1 but is a near-black navy that stops reading as a link at 14px.
    850: '#1565C0',
    900: '#0D47A1',
  },

  /** Orange — the brand / primary. */
  orange: {
    50: '#FFF4EE',
    100: '#FFE5D8',
    200: '#FFCCB5',
    300: '#FFB38F',
    400: '#FF8E5C',
    500: '#F86A36',
    600: '#F05B27',
    700: '#EB5424', // primary
    800: '#C9441E',
    900: '#9E3416',
  },

  /** Green — success. */
  green: {
    25: '#F7FDF9', // wash
    50: '#E7FAF9',
    100: '#F0FFF4',
    200: '#BEDECE',
    300: '#9AE6B4',
    400: '#68D391',
    500: '#38A169',
    550: '#12855A', // graphical fill — bright enough to read, dark enough for white text
    600: '#00695C',
    700: '#094A25',
    800: '#002C26',
    900: '#001E18',
  },

  /** Red — error / critical. */
  red: {
    25: '#FFFAFA', // wash
    50: '#FEF5F5',
    100: '#FEECEC',
    200: '#FEB2B2',
    300: '#FC8181',
    400: '#F56B6B',
    500: '#E53E3E',
    550: '#DC2F2F', // graphical fill
    600: '#C53030',
    700: '#9B2C2C',
    800: '#742A2A',
    900: '#63171B',
  },

  /** Yellow — warning. */
  yellow: {
    25: '#FFFDF6', // wash
    50: '#FFFBEC',
    100: '#FFF9E0',
    200: '#FFF2BD',
    300: '#FFE794',
    400: '#FFD94D',
    500: '#FACC15',
    600: '#EAB308',
    700: '#B2910B',
    750: '#AF6400', // graphical fill — amber, since yellow cannot reach 3:1 on white.
    //      Gold-leaning and as light as white text allows: white on it is 4.52:1,
    //      and the StepTracker's skipped marker prints a numeral on it.
    800: '#856404',
    900: '#704F00',
  },

  /** Neutral — light surfaces, borders, dividers. */
  neutral: {
    50: '#F9FAFB',
    100: '#F8F8FA',
    200: '#F4F5F6',
    300: '#F3F4F5',
    400: '#E6E8EC',
    500: '#E1E4E8',
    600: '#DDE0E5',
    700: '#D7DBE0',
    800: '#D1D5DD',
    900: '#DCDFE4',
    1000: '#C4C9D2',
  },

  /** Ink — text & dark slate tones. */
  ink: {
    50: '#808B9E',
    100: '#5D6B83',
    200: '#55647C',
    300: '#54637B',
    400: '#455571',
    500: '#44546F', // icon color
    600: '#3C4D6A',
    700: '#2C3E5D',
    800: '#172B4D',
    900: '#292A2E',
  },

  /**
   * Categorical — hues that group by *kind*, where the colour carries no severity.
   *
   * The only family here that is not a ramp, because it is not measuring anything: the
   * canvas palette needs tiles that are told apart at a glance and mean nothing in
   * order. They deliberately sit outside `blue` / `yellow` / `green`, which the status
   * roles own: a node tile borrowing `status.info` would say "informational" about a step
   * that is simply a task.
   *
   * Each pair is a glyph on its own tint — a graphical object, so the floor is WCAG
   * 1.4.11's 3:1 rather than 4.5:1. Measured, as of naming them:
   *
   *   violet 4.10 · blue 3.46 · rose 3.93 · **amber 1.94** · **teal 2.83**
   *
   * Amber and teal do not clear the floor. They were the same values before this role
   * existed — naming them is what made it measurable — so they are recorded here rather
   * than quietly corrected, because changing them changes how every canvas looks and that
   * is the owner's call. The same hue and saturation clears 3:1 at `#C27D08` (3.04) and
   * `#0D9D75` (3.07). They are deliberately NOT in check-contrast.ts yet: adding them
   * would fail the gate, and a waiver should be granted, not assumed.
   */
  categorical: {
    violetFg: '#7C4DFF',
    violetBg: '#EFEAFE',
    blueFg: '#2E7CF6',
    blueBg: '#E8F1FE',
    amberFg: '#F59E0B',
    amberBg: '#FFF1E3',
    roseFg: '#D4405C',
    roseBg: '#FDECEF',
    tealFg: '#0EA47A',
    tealBg: '#E4F6EF',
  },
} as const;

export type Palette = typeof palette;
export type ColorFamily = keyof Omit<Palette, 'white' | 'black' | 'sidebar'>;
