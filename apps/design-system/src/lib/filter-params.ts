import type { FilterSelection } from '@ds/components';

/** The filter a list opens with, from its address: `?status=inactive&accounts=has`, several values split by commas. */
export function filterFromParams(params: { get: (name: string) => string | null }, ids: string[]): FilterSelection {
  return Object.fromEntries(
    ids.flatMap((id) => {
      const picked = params.get(id)?.split(',').filter(Boolean) ?? [];
      return picked.length ? [[id, picked]] : [];
    }),
  );
}
