/** Customize Your Dashboard, variation 2: the window stays in the center; only the pointer and notes move. */
import { play } from './customize-dashboard.mjs';

export { url, size, storage } from './customize-dashboard.mjs';
export const script = (tour) => play(tour, { still: true });
