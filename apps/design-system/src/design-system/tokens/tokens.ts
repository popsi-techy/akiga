/**
 * Semantic design tokens — the vocabulary components consume.
 * Everything here maps PRIMITIVES (palette.ts) + scales to product ROLES.
 * Components MUST use these, never raw palette values or literals.
 */
import { palette as p } from './palette';

/* ------------------------------------------------------------------ *
 * COLOR — semantic roles (light theme). Dark theme derives from these.
 * ------------------------------------------------------------------ */
export const color = {
  // Backgrounds (page-level)
  background: {
    canvas: p.white, //          page background
    subtle: p.neutral[50], //    alternate / striped surfaces
    sunken: p.neutral[100], //   wells, code blocks
    sidebar: p.sidebar, //       product dark navigation
    emailPreview: p.neutral[400], // #E6E8EC — email template outer canvas
  },
  // Surfaces (component-level)
  surface: {
    default: p.white, //         cards, sheets, menus
    hover: p.neutral[50],
    selected: p.orange[50], //       #FFF4EE selected row / list pick
    selectedHover: p.orange[100], // #FFE5D8 selected + hover
    /*
      An unavailable control's fill. `neutral[1000]`, not the [100] it was: at #F8F8FA it
      sat 1.06:1 off white and 1.01:1 off `background.subtle`, so a disabled button was
      invisible on every surface in the system — on a `subtle` panel it vanished entirely.
      #C4C9D2 is 1.59:1 against that panel: a gray slab you can see, still receding from
      anything enabled beside it.
    */
    disabled: p.neutral[1000],
    inverse: p.ink[800],
  },
  // Borders & dividers
  border: {
    // Quieter than `subtle` — a frame on a filled well (`bg-subtle`) where a
    // hairline would double the edge. Decorative only; never a control boundary.
    faint: p.neutral[300], //    #F3F4F5 inset frames
    subtle: p.neutral[400], //   #E6E8EC hairlines
    default: p.neutral[500], //  #E1E4E8 default control border
    // Boundary of an interactive control that carries no fill of its own — an
    // unchecked checkbox or radio. WCAG 1.4.11 wants >= 3:1 against the surface
    // behind it, which the hairline borders above cannot reach (default 1.28:1,
    // strong 1.66:1), so those must never outline a control.
    control: p.ink[300], //       #54637B unchecked checkbox / radio
    strong: p.neutral[1000], //  #C4C9D2 emphasized border
    focus: p.orange[700], //     focus ring (brand)
  },
  // Text
  text: {
    primary: p.ink[800], //      #172B4D headings & body
    secondary: p.ink[500], //    #44546F secondary text
    tertiary: p.ink[300], //     #54637B muted
    disabled: p.ink[50], //      #808B9E disabled / placeholder
    inverse: p.white, //         on dark surfaces
    // Every text-only control: "View details", "Clear all", "Make default". Blue,
    // not brand orange — a screen gets one orange, and it belongs to the action the
    // reader is meant to take next, not to every secondary link competing with it.
    link: p.blue[850], //        #1565C0 (5.7:1 on white, 5.4:1 on subtle)
    // Small brand-colored TEXT uses the darker orange for AA (#EB5424 is only 3.6:1).
    // The vibrant #EB5424 (brand.primary) is reserved for fills, indicators, focus, and large text.
    brand: p.orange[800], //     #C9441E (4.85:1 on white)
  },
  // Icons
  icon: {
    default: p.ink[500], //      #44546F
    subtle: p.ink[50],
    inverse: p.white,
    brand: p.orange[700],
  },
  // Brand / primary
  brand: {
    primary: p.orange[700], //         #EB5424
    primaryHover: p.orange[800], //    #C9441E
    primaryActive: p.orange[900], //   #9E3416
    onPrimary: p.white,
    subtle: p.orange[50], //           tint background (avatars, icon squares)
    subtleHover: p.orange[100],
    border: p.orange[200],
    // The soft ring behind a marker for the thing you are on — the StepTracker's
    // current step. Two rungs up from `subtle`: a halo at tint strength is
    // invisible against the card it sits on, which is the whole job.
    halo: p.orange[200], //            #FFCCB5
  },
  // Status — each role: fg (text/icon), solid (dot/emphasis), subtle (bg), border, onSolid
  // fg meets WCAG AA (>=4.5:1) as small text on its own `subtle` bg;
  // onSolid meets AA on `solid`. Enforced by `npm run check:contrast`.
  // `fg` is for text and `solid` for filled chips (which carry `onSolid` text).
  // `fill` is the graphical role — progress bars, chart segments, legend dots —
  // where the colour is the information, not a background for words. It exists
  // because `fg` was being used for fills: those values are chosen to be dark
  // enough for AA *text*, so as a bar they read heavy and muddy. Every `fill`
  // clears 3:1 on surface (WCAG 1.4.11) with margin, and also 4.5:1 under white
  // text, so a consumer that labels a bar cannot accidentally fall below AA.
  //
  // `border` outlines a tinted `subtle` surface (chip, callout, lane label). It has
  // to be visible against that fill or the shape has no edge — the first pass took
  // each family's [200] step blindly, which for blue and yellow is a near-white that
  // vanished on its own tint (1.07:1 and 1.08:1) while red read fine at 1.60:1. These
  // are chosen so every intent lands in one band, 1.57–1.80:1 against its own
  // `subtle`, and stays well clear of `fg` so the outline never competes with the
  // words inside it. Enforced by `npm run check:contrast`. The band is luminance
  // only, which understates high-chroma hues — `warning` sits deliberately below it
  // and is waived, see the note there.
  status: {
    // `mark` is the intent's colour as a chart draws it — a donut segment, a bar, a
    // legend dot. It is the hue a reader names (red, orange, yellow, blue), not the
    // contrast-darkened `fill`: `fill` must carry white text and clear 3:1 on its own,
    // which turns yellow into amber-brown and pushes orange toward red. A mark never
    // stands alone — every chart prints its label and value beside it — so 1.4.11's
    // 3:1 is met by that text, and `mark` is reported, not enforced, by check-contrast.
    // Use `fill` for a marker that carries text; `mark` for data.
    // `wash` is the lightest tint of an intent — for a note that tints a whole block of
    // reading text (a report insight), where `subtle` across several stacked notes
    // turns the page into a wall of colour. Text on it is checked like text on `subtle`.
    info: { fg: p.blue[900], solid: p.blue[800], fill: p.blue[800], subtle: p.blue[50], wash: p.blue[25], mark: p.blue[800], border: p.blue[500], onSolid: p.white },
    // `halo` is the soft ring behind a filled marker (StepTracker's done step) —
    // two rungs up from `subtle`, which disappears against a card.
    success: { fg: p.green[600], solid: p.green[600], fill: p.green[550], subtle: p.green[100], wash: p.green[25], mark: p.green[550], border: p.green[400], onSolid: p.white, halo: p.green[200] },
    // `border` is yellow[300] at the owner's direction — two steps softer than the
    // band and below VISIBLE_MIN (1.18:1 on its own tint), so it is carried as a
    // documented waiver in check-contrast.ts rather than by lowering the floor.
    // Yellow is the highest-chroma family here, so it survives a lower ratio than a
    // pale blue would; even so this is the faintest outline in the set. If a Medium
    // chip ever needs to read as clearly bounded, [400] (1.33:1) is the step back.
    warning: { fg: p.yellow[800], solid: p.yellow[500], fill: p.yellow[750], subtle: p.yellow[50], wash: p.yellow[25], mark: p.yellow[500], border: p.yellow[300], onSolid: p.ink[900], halo: p.yellow[200] },
    // Between warning and danger — the orange step. Exists so a four-level scale
    // (e.g. Risk Score) has a distinct hue per level instead of reusing one twice.
    // `subtle` is orange[50], matching every other intent's [50]-weight tint. It was
    // [100] to avoid colliding with `brand-subtle`, but [100] sits 1.20:1 off white
    // where the others sit 1.03–1.08, so a High chip read three times heavier than
    // its neighbours in the same ramp. The collision is not a real problem here: what
    // separates caution from brand is the orange border and orange text, not the
    // tint. Only an unbordered fill should worry about it. Same story for
    // `surface.selected` (also orange[50]): a High chip inside a selected row shares
    // the row's fill, and the border is what still reads it as a chip — verified.
    caution: { fg: p.orange[900], solid: p.orange[800], fill: p.orange[800], subtle: p.orange[50], wash: p.orange[50], mark: p.orange[500], border: p.orange[300], onSolid: p.white },
    danger: { fg: p.red[600], solid: p.red[600], fill: p.red[550], subtle: p.red[50], wash: p.red[25], mark: p.red[550], border: p.red[200], onSolid: p.white },
    neutral: { fg: p.ink[500], solid: p.neutral[1000], fill: p.ink[50], subtle: p.neutral[100], wash: p.neutral[50], mark: p.ink[50], border: p.neutral[1000], onSolid: p.ink[800] },
  },
  /**
   * File-format marks — the tinted tile behind an attachment's glyph.
   *
   * A *kind*, not a state, which is why this is its own group rather than a reach into
   * `status`. Red-for-PDF and blue-for-Word are a filing convention every reader
   * already has, and spending `danger` on it would make red mean "failed" in one place and
   * "PDF" four pixels away.
   *
   * Deliberately one step off the matching status tints so the two never look identical:
   * `[100]`-weight fills where status uses `[50]`, so a file tile reads as a solid little
   * object rather than as a status wash.
   *
   * `fg` is a glyph on `subtle` — a graphical object, so the floor is WCAG 1.4.11's 3:1
   * rather than 4.5:1. Enforced in check-contrast.ts.
   */
  file: {
    pdf: { fg: p.red[600], subtle: p.red[100] },
    word: { fg: p.blue[800], subtle: p.blue[300] },
    image: { fg: p.green[500], subtle: p.green[100] },
    /** A data file for an import — the categorical teal, so it is not read as a document. */
    csv: { fg: p.categorical.tealFg, subtle: p.categorical.tealBg },
    /** Anything the field accepts but cannot name — stays greyscale. */
    other: { fg: p.ink[500], subtle: p.neutral[100] },
  },
  /**
   * Canvas — the flow builder's own surfaces.
   *
   * `section` is the icon tile a node wears, by the palette section it came from, so an
   * item looks the same in the sidebar, on the canvas and in a preview of it. It was six
   * hexes copied into four files — the builder page, the workflow visuals, the policy
   * preview and the FlowCanvas docs — which is four places to change and four chances to
   * miss one.
   */
  flow: {
    /** Start / End terminal pills. */
    terminal: p.blue[400],
    /*
     * No section may wear a status hue. On a run canvas each block also carries how it ran —
     * a green check, a red "!", a green or red outline — and a teal tile, an amber tile or a
     * rose tile read as that verdict before the badge does. So Branching, Lifecycle and Flow
     * Control share Tasks' blue for now; Filters keep violet. (Owner, 2026-10-21.)
     */
    section: {
      filters: { bg: p.categorical.violetBg, fg: p.categorical.violetFg },
      tasks: { bg: p.categorical.blueBg, fg: p.categorical.blueFg },
      branching: { bg: p.categorical.blueBg, fg: p.categorical.blueFg },
      /**
       * Lifecycle operations reach into a connected system and change an account's state.
       * They had their own rose so "delete the account" never looked like "notify the
       * manager" — but rose reads as a failure on a run canvas. Blue until a non-status
       * hue is chosen for them; the block's own icon still tells them apart.
       */
      lifecycle: { bg: p.categorical.blueBg, fg: p.categorical.blueFg },
      flowControl: { bg: p.categorical.blueBg, fg: p.categorical.blueFg },
    },
  },
  /**
   * Chart series for categories that carry no meaning of their own — "how access was
   * given", "kind of rule". Drawn from the categorical palette, never the `status`
   * ramp: a status hue says good or bad, so a category that happened to land on
   * success-green or caution-orange would read as a verdict it is not. Anything that
   * *is* a state (Done, Overdue, Covered) takes its status `mark` instead.
   * In order — a chart hands them out series1, series2, … so the sequence is stable.
   *
   * The ORDER is validated, not chosen by eye (dataviz validator, light surface): every
   * adjacent pair stays apart for colour-blind readers. The old order put violet second,
   * and blue↔violet measured ΔE 2.9 for deuteranopes (near-identical) and 12.4 at full
   * colour vision (below the 15 floor) — every two-series chart in the product was hard to
   * read. Blue, teal, violet, amber, rose: worst adjacent pair ΔE 20.2 (deutan), 24.1
   * normal. Amber sits at 2.09:1 on the surface, so a chart using it keeps its legend text.
   */
  chart: {
    series1: p.categorical.blueFg,
    series2: p.categorical.tealFg,
    series3: p.categorical.violetFg,
    series4: p.categorical.amberFg,
    series5: p.categorical.roseFg,
  },
  // Risk-score tiers map onto the `status` roles above via RiskScoreChip — no separate
  // risk palette. One hue per level so severity reads as a ramp:
  //   Low → info (blue) · Medium → warning (yellow) · High → caution (orange) · Critical → danger (red)
  // Low is info, not neutral or success: grey says "no data" and green says "all clear",
  // but a low score is a real measurement. See docs/product/07-experience/visual-language.md §5.2.
} as const;

/* ------------------------------------------------------------------ *
 * TYPOGRAPHY — DM Sans. rem-based; base = 14px (0.875rem).
 * ------------------------------------------------------------------ */
export const fontFamily = {
  sans: "'DM Sans Variable', 'DM Sans', system-ui, -apple-system, Segoe UI, Roboto, sans-serif",
  mono: "'DM Mono', ui-monospace, SFMono-Regular, Menlo, monospace",
} as const;

export const fontWeight = {
  regular: 400,
  medium: 500,
  semibold: 600,
  bold: 700,
} as const;

/** Each style: [fontSize, { lineHeight, fontWeight, letterSpacing }] */
export const typography = {
  display: { fontSize: '2rem', lineHeight: '2.5rem', fontWeight: fontWeight.bold, letterSpacing: '-0.02em' }, // 32/40
  h1: { fontSize: '1.75rem', lineHeight: '2.25rem', fontWeight: fontWeight.bold, letterSpacing: '-0.02em' }, // 28/36
  h2: { fontSize: '1.5rem', lineHeight: '2rem', fontWeight: fontWeight.bold, letterSpacing: '-0.01em' }, // 24/32
  h3: { fontSize: '1.25rem', lineHeight: '1.75rem', fontWeight: fontWeight.semibold, letterSpacing: '-0.01em' }, // 20/28
  h4: { fontSize: '1.125rem', lineHeight: '1.625rem', fontWeight: fontWeight.semibold, letterSpacing: '0' }, // 18/26
  h5: { fontSize: '1rem', lineHeight: '1.5rem', fontWeight: fontWeight.semibold, letterSpacing: '0' }, // 16/24
  /* Card title — 15/20 regular. An owner-set style: it sits between h5 (16/600) and
   * body (14/400) so a rail card's heading names its contents without competing with
   * the page's own headings. Off the modular scale on purpose; named here so it is a
   * type choice rather than an arbitrary `text-[15px]` at one call site. */
  cardTitle: { fontSize: '0.9375rem', lineHeight: '1.25rem', fontWeight: fontWeight.regular, letterSpacing: '0' }, // 15/20
  bodyLg: { fontSize: '1rem', lineHeight: '1.5rem', fontWeight: fontWeight.regular, letterSpacing: '0' }, // 16/24
  body: { fontSize: '0.875rem', lineHeight: '1.25rem', fontWeight: fontWeight.regular, letterSpacing: '0' }, // 14/20 (base)
  bodySm: { fontSize: '0.8125rem', lineHeight: '1.125rem', fontWeight: fontWeight.regular, letterSpacing: '0' }, // 13/18
  caption: { fontSize: '0.75rem', lineHeight: '1rem', fontWeight: fontWeight.regular, letterSpacing: '0' }, // 12/16

  /* --- Emphasis pairs -------------------------------------------------
   * Each body size has exactly ONE emphasised partner, and it steps to 600,
   * not 500. In DM Sans the 400 -> 500 delta is ~1.7% of width: at 12-14px it
   * is not a perceptible step, so a "medium" row title read as plain body and
   * the hierarchy silently collapsed. 400 -> 600 reads.
   *
   * These replace the ad-hoc `text-body-sm font-medium` style of pairing. A
   * size class now carries its own weight, so emphasis is a *type choice*,
   * never a weight utility bolted on at the call site. */
  // MEDIUM (500) — the soft step. Reads as emphasis at 15px and up; at 12-14px the
  // 400 -> 500 delta is ~1.7% of width in DM Sans and barely registers. Use it when
  // you want a label to sit *slightly* above its neighbours without the firmness of
  // 600 — a field value beside its label, say. If the emphasis has to be obvious at
  // small sizes, reach for `-strong`.
  bodyMedium: { fontSize: '0.875rem', lineHeight: '1.25rem', fontWeight: fontWeight.medium, letterSpacing: '0.01em' }, // 14/20 +1% tracking
  bodySmMedium: { fontSize: '0.8125rem', lineHeight: '1.125rem', fontWeight: fontWeight.medium, letterSpacing: '0' }, // 13/18
  captionMedium: { fontSize: '0.75rem', lineHeight: '1rem', fontWeight: fontWeight.medium, letterSpacing: '0' }, // 12/16

  // STRONG (600) — the firm step. The default choice for emphasis in dense UI: a row's
  // primary line against its secondary, a field value, a chip label.
  bodyStrong: { fontSize: '0.875rem', lineHeight: '1.25rem', fontWeight: fontWeight.semibold, letterSpacing: '0' }, // 14/20
  bodySmStrong: { fontSize: '0.8125rem', lineHeight: '1.125rem', fontWeight: fontWeight.semibold, letterSpacing: '0' }, // 13/18
  captionStrong: { fontSize: '0.75rem', lineHeight: '1rem', fontWeight: fontWeight.semibold, letterSpacing: '0' }, // 12/16
  overline: { fontSize: '0.75rem', lineHeight: '1rem', fontWeight: fontWeight.semibold, letterSpacing: '0.06em', textTransform: 'uppercase' as const }, // 12/16
  micro: { fontSize: '0.625rem', lineHeight: '0.875rem', fontWeight: fontWeight.semibold, letterSpacing: '0' }, // 10/14 — badge initials, tiny eyebrows
  stat: { fontSize: '1.5rem', lineHeight: '1.75rem', fontWeight: fontWeight.bold, letterSpacing: '-0.01em' }, // 24/28 — KPI / metric numerals
} as const;

export type TypographyToken = keyof typeof typography;

/* ------------------------------------------------------------------ *
 * SPACING — 4px base scale.
 * ------------------------------------------------------------------ */
export const spacing = {
  0: '0px',
  0.5: '2px',
  1: '4px',
  2: '8px',
  3: '12px',
  4: '16px',
  5: '20px',
  6: '24px',
  8: '32px',
  10: '40px',
  12: '48px',
  16: '64px',
  20: '80px',
  24: '96px',
} as const;

/* ------------------------------------------------------------------ *
 * RADIUS
 * ------------------------------------------------------------------ */
export const radius = {
  none: '0px',
  xs: '4px',
  sm: '6px',
  md: '8px', //   inputs, buttons
  lg: '12px', //  cards
  xl: '16px', //  large cards / modals
  '2xl': '20px',
  avatar: '6px', // soft rounded-square avatars (same step as radius.sm)
  pill: '9999px',
} as const;

/* ------------------------------------------------------------------ *
 * ELEVATION — subtle, enterprise. Shadow color = ink-based, low alpha.
 * ------------------------------------------------------------------ */
export const elevation = {
  none: 'none',
  xs: '0 1px 2px 0 rgba(23, 43, 77, 0.04)',
  sm: '0 1px 3px 0 rgba(23, 43, 77, 0.06), 0 1px 2px 0 rgba(23, 43, 77, 0.04)',
  md: '0 4px 8px -2px rgba(23, 43, 77, 0.08), 0 2px 4px -2px rgba(23, 43, 77, 0.04)',
  lg: '0 12px 16px -4px rgba(23, 43, 77, 0.08), 0 4px 6px -2px rgba(23, 43, 77, 0.04)',
  xl: '0 20px 24px -4px rgba(23, 43, 77, 0.10), 0 8px 8px -4px rgba(23, 43, 77, 0.04)',
  /** Under a pinned header, only while content has scrolled beneath it (ADR-0096). md, a quarter lighter. */
  scroll: '0 4px 8px -2px rgba(23, 43, 77, 0.06), 0 2px 4px -2px rgba(23, 43, 77, 0.03)',
} as const;

/* ------------------------------------------------------------------ *
 * MOTION
 * ------------------------------------------------------------------ */
export const motion = {
  duration: {
    instant: '80ms',
    fast: '120ms',
    base: '200ms',
    slow: '300ms',
    slower: '400ms',
  },
  easing: {
    standard: 'cubic-bezier(0.2, 0, 0, 1)',
    decelerate: 'cubic-bezier(0, 0, 0, 1)',
    accelerate: 'cubic-bezier(0.3, 0, 1, 1)',
    emphasized: 'cubic-bezier(0.2, 0, 0, 1)',
  },
} as const;

/* ------------------------------------------------------------------ *
 * Z-INDEX — one scale to avoid stacking wars.
 * ------------------------------------------------------------------ */
export const zIndex = {
  base: 0,
  raised: 10,
  sticky: 1100,
  dropdown: 1200,
  drawer: 1300,
  modal: 1400,
  toast: 1500,
  tooltip: 1600,
} as const;

/* ------------------------------------------------------------------ *
 * BREAKPOINTS & LAYOUT
 * ------------------------------------------------------------------ */
export const breakpoints = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
} as const;

export const layout = {
  // Fits the widest label (Birthright Policies, nested) with breathing room, on the 4px grid.
  sidebarWidth: '240px',
  sidebarCollapsedWidth: '72px',
  topbarHeight: '56px',
  contentMaxWidth: '1440px',
} as const;

/* ------------------------------------------------------------------ *
 * CONTROL HEIGHT — the single scale ALL form controls share (Button,
 * Input, Select). Same size ⇒ identical height, so controls always align.
 * ------------------------------------------------------------------ */
export const controlHeight = {
  /**
   * Very dense numeric and settings grids — a column of stepper-width fields where
   * 36px reads as a stack of boxes rather than a set of values.
   *
   * Deliberately NOT the product default: `xs` buys density by giving up the
   * comfortable target, so it belongs where the fields are small, numerous and
   * adjacent. Anywhere a control sits beside a `sm` Button it must be `sm` too, or
   * the toolbar stops lining up — which is the whole reason this scale exists.
   */
  xs: '32px',
  sm: '36px',
  md: '40px',
  lg: '48px',
} as const;
