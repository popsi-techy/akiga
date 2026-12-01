/**
 * The admin dashboard's layout, as the admin arranged it: the order of the summary tiles, which
 * cards sit in which row and in what order, and which tiles and cards are hidden. Saved in this
 * browser when the admin presses Done, so the arrangement survives a reload.
 */

/** At most this many cards share a row; more and the cards get too narrow to read. */
export const MAX_PER_ROW = 4;

export const TILE_IDS = ['applications', 'identities', 'entitlements', 'orphans'] as const;
export const CARD_IDS = ['access-cert', 'deadlines', 'quick-actions', 'sod-policies', 'high-risk-sod', 'sod-users'] as const;

export type TileId = (typeof TILE_IDS)[number];
export type CardId = (typeof CARD_IDS)[number];

export interface DashboardLayout {
  tiles: TileId[];
  /** The cards on the dashboard, row by row. A hidden card is in no row. */
  rows: CardId[][];
  /** Hidden tiles and cards. */
  hidden: string[];
}

export const DEFAULT_LAYOUT: DashboardLayout = {
  tiles: [...TILE_IDS],
  rows: [
    ['access-cert', 'deadlines', 'quick-actions'],
    ['sod-policies', 'high-risk-sod', 'sod-users'],
  ],
  hidden: [],
};

const KEY = 'iga.dashboard-layout.v1';

export const cloneLayout = (l: DashboardLayout): DashboardLayout => ({
  tiles: [...l.tiles],
  rows: l.rows.map((r) => [...r]),
  hidden: [...l.hidden],
});

export const sameLayout = (a: DashboardLayout, b: DashboardLayout) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The saved layout, made safe: unknown ids are dropped, and a tile or card added to the product
 * after the layout was saved is put back (a card at the end of the last row with room).
 */
export function readLayout(): DashboardLayout {
  let saved: Partial<DashboardLayout> | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(KEY) ?? 'null');
  } catch {
    saved = null;
  }
  if (!saved) return cloneLayout(DEFAULT_LAYOUT);
  const tiles = (saved.tiles ?? []).filter((t): t is TileId => (TILE_IDS as readonly string[]).includes(t));
  TILE_IDS.forEach((t) => !tiles.includes(t) && tiles.push(t));
  const seen = new Set<string>();
  const rows = (saved.rows ?? [])
    .map((r) => r.filter((c): c is CardId => (CARD_IDS as readonly string[]).includes(c) && !seen.has(c) && Boolean(seen.add(c))).slice(0, MAX_PER_ROW))
    .filter((r) => r.length > 0);
  const hiddenSaved = saved.hidden ?? [];
  CARD_IDS.forEach((c) => {
    if (seen.has(c) || hiddenSaved.includes(c)) return;
    const last = rows[rows.length - 1];
    if (last && last.length < MAX_PER_ROW) last.push(c);
    else rows.push([c]);
  });
  const hidden = hiddenSaved.filter(
    (id) => (TILE_IDS as readonly string[]).includes(id) || ((CARD_IDS as readonly string[]).includes(id) && !seen.has(id)),
  );
  return { tiles, rows, hidden };
}

export function writeLayout(l: DashboardLayout) {
  try {
    if (sameLayout(l, DEFAULT_LAYOUT)) localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, JSON.stringify(l));
  } catch {
    /* Storage blocked: the layout lasts until the page is left. */
  }
}

export function swapRows(l: DashboardLayout, a: number, b: number): DashboardLayout {
  const rows = l.rows.map((r) => [...r]);
  [rows[a], rows[b]] = [rows[b], rows[a]];
  return { ...l, rows };
}

/** Shows or hides a tile or card. A card shown again goes at the end of the last row with room. */
export function setShown(l: DashboardLayout, id: string, shown: boolean): DashboardLayout {
  const next = cloneLayout(l);
  const isCard = (CARD_IDS as readonly string[]).includes(id);
  if (!shown) {
    if (!next.hidden.includes(id)) next.hidden.push(id);
    if (isCard) next.rows = next.rows.map((r) => r.filter((c) => c !== id)).filter((r) => r.length > 0);
    return next;
  }
  next.hidden = next.hidden.filter((h) => h !== id);
  if (isCard && !next.rows.some((r) => r.includes(id as CardId))) {
    const last = next.rows[next.rows.length - 1];
    if (last && last.length < MAX_PER_ROW) last.push(id as CardId);
    else next.rows.push([id as CardId]);
  }
  return next;
}
