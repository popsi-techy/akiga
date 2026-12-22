/**
 * A dashboard's layout, as its reader arranged it: the order of the summary tiles, which cards sit
 * in which row and in what order, and which tiles and cards are hidden. Each dashboard (admin,
 * reviewer, end user) and the All Identities overview give a spec: what it can show, its default rows and its storage key. Saved in
 * this browser on Done, so the arrangement survives a reload.
 */

/** At most this many cards share a row; more and the cards get too narrow to read. */
export const MAX_PER_ROW = 4;

export interface DashboardLayout<T extends string = string, C extends string = string> {
  tiles: T[];
  /** The cards on the dashboard, row by row. A hidden card is in no row. */
  rows: C[][];
  /** Hidden tiles and cards. */
  hidden: string[];
}

export interface DashboardSpec<T extends string = string, C extends string = string> {
  /** Where the arrangement is saved. */
  storageKey: string;
  /** Every tile and card, in the default order. */
  tiles: readonly T[];
  rows: readonly (readonly C[])[];
  /** Tiles and cards that start hidden: offered in Dashboard Cards, off until the reader turns them on. */
  hidden?: readonly (T | C)[];
}

export const cardIdsOf = <C extends string>(spec: DashboardSpec<string, C>): C[] => spec.rows.flat();

export const defaultLayout = <T extends string, C extends string>(spec: DashboardSpec<T, C>): DashboardLayout<T, C> => ({
  tiles: [...spec.tiles],
  rows: spec.rows.filter((r) => r.some((c) => !spec.hidden?.includes(c))).map((r) => r.filter((c) => !spec.hidden?.includes(c))),
  hidden: [...(spec.hidden ?? [])],
});

/* ------------------------------------------------------------------ the dashboards */

export type TileId = 'applications' | 'identities' | 'entitlements' | 'orphans';
export type CardId = 'access-cert' | 'deadlines' | 'quick-actions' | 'sod-policies' | 'high-risk-sod' | 'sod-users';

export const ADMIN_DASHBOARD: DashboardSpec<TileId, CardId> = {
  storageKey: 'iga.dashboard-layout.v1',
  tiles: ['applications', 'identities', 'entitlements', 'orphans'],
  rows: [
    ['access-cert', 'deadlines', 'quick-actions'],
    ['sod-policies', 'high-risk-sod', 'sod-users'],
  ],
};

export type ReviewerTileId = 'applications' | 'business-roles' | 'technical-roles' | 'entitlements';
export type ReviewerCardId = 'certification-status' | 'certification-progress' | 'request-decisions' | 'pending-requests' | 'work-items-list' | 'sponsored-users' | 'sod-violations';

export const REVIEWER_DASHBOARD: DashboardSpec<ReviewerTileId, ReviewerCardId> = {
  // v2: laid out as the product's Governance Dashboard (directory tiles, a chart beside each list).
  storageKey: 'iga.reviewer-dashboard-layout.v2',
  tiles: ['applications', 'business-roles', 'technical-roles', 'entitlements'],
  rows: [
    ['certification-status', 'certification-progress'],
    ['request-decisions', 'pending-requests'],
    ['work-items-list', 'sponsored-users', 'sod-violations'],
  ],
};

export type EndUserTileId = 'my-applications' | 'my-entitlements' | 'my-technical-roles' | 'my-business-roles';
export type EndUserCardId = 'expiring-access' | 'my-requests' | 'request-access' | 'profile' | 'item-decisions' | 'request-status';

export const END_USER_DASHBOARD: DashboardSpec<EndUserTileId, EndUserCardId> = {
  storageKey: 'iga.end-user-dashboard-layout.v1',
  tiles: ['my-applications', 'my-entitlements', 'my-technical-roles', 'my-business-roles'],
  rows: [
    ['expiring-access', 'my-requests', 'request-access'],
    ['item-decisions', 'request-status', 'profile'],
  ],
};

export type IdentitiesCardId = 'classification' | 'risk-analysis' | 'manager-coverage' | 'inactive-with-accounts' | 'no-accounts';

/** All Identities: cards only, no summary tiles. */
export const IDENTITIES_OVERVIEW: DashboardSpec<never, IdentitiesCardId> = {
  storageKey: 'iga.identities-overview-layout.v1',
  tiles: [],
  rows: [['classification', 'risk-analysis'], ['manager-coverage', 'inactive-with-accounts'], ['no-accounts']],
};

/* ------------------------------------------------------------------ arranging */

export const cloneLayout = <T extends string, C extends string>(l: DashboardLayout<T, C>): DashboardLayout<T, C> => ({
  tiles: [...l.tiles],
  rows: l.rows.map((r) => [...r]),
  hidden: [...l.hidden],
});

export const sameLayout = (a: DashboardLayout, b: DashboardLayout) => JSON.stringify(a) === JSON.stringify(b);

/**
 * The saved layout, made safe: unknown ids are dropped, and a tile or card added to the product
 * after the layout was saved is put back (a card at the end of the last row with room).
 */
export function readLayout<T extends string, C extends string>(spec: DashboardSpec<T, C>): DashboardLayout<T, C> {
  const tileIds = spec.tiles as readonly string[];
  const cardIds = cardIdsOf(spec) as readonly string[];
  let saved: Partial<DashboardLayout> | null = null;
  try {
    saved = JSON.parse(localStorage.getItem(spec.storageKey) ?? 'null');
  } catch {
    saved = null;
  }
  if (!saved) return defaultLayout(spec);
  const tiles = (saved.tiles ?? []).filter((t): t is T => tileIds.includes(t));
  spec.tiles.forEach((t) => !tiles.includes(t) && tiles.push(t));
  const seen = new Set<string>();
  const rows = (saved.rows ?? [])
    .map((r) => r.filter((c): c is C => cardIds.includes(c) && !seen.has(c) && Boolean(seen.add(c))).slice(0, MAX_PER_ROW))
    .filter((r) => r.length > 0);
  const hiddenSaved = saved.hidden ?? [];
  cardIdsOf(spec).forEach((c) => {
    if (seen.has(c) || hiddenSaved.includes(c)) return;
    const last = rows[rows.length - 1];
    if (last && last.length < MAX_PER_ROW) last.push(c);
    else rows.push([c]);
  });
  const hidden = hiddenSaved.filter(
    (id) => tileIds.includes(id) || (cardIds.includes(id) && !seen.has(id)),
  );
  return { tiles, rows, hidden };
}

export function writeLayout(spec: DashboardSpec, l: DashboardLayout) {
  try {
    if (sameLayout(l, defaultLayout(spec))) localStorage.removeItem(spec.storageKey);
    else localStorage.setItem(spec.storageKey, JSON.stringify(l));
  } catch {
    /* Storage blocked: the layout lasts until the page is left. */
  }
}

export function swapRows<T extends string, C extends string>(l: DashboardLayout<T, C>, a: number, b: number): DashboardLayout<T, C> {
  const rows = l.rows.map((r) => [...r]);
  [rows[a], rows[b]] = [rows[b], rows[a]];
  return { ...l, rows };
}

/** Shows or hides a tile or card. A card shown again goes at the end of the last row with room. */
export function setShown<T extends string, C extends string>(spec: DashboardSpec<T, C>, l: DashboardLayout<T, C>, id: string, shown: boolean): DashboardLayout<T, C> {
  const next = cloneLayout(l);
  const isCard = (cardIdsOf(spec) as string[]).includes(id);
  if (!shown) {
    if (!next.hidden.includes(id)) next.hidden.push(id);
    if (isCard) next.rows = next.rows.map((r) => r.filter((c) => c !== id)).filter((r) => r.length > 0);
    return next;
  }
  next.hidden = next.hidden.filter((h) => h !== id);
  if (isCard && !next.rows.some((r) => r.includes(id as C))) {
    const last = next.rows[next.rows.length - 1];
    if (last && last.length < MAX_PER_ROW) last.push(id as C);
    else next.rows.push([id as C]);
  }
  return next;
}
