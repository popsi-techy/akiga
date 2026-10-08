/**
 * Where an identity works. The identity seed carries department but not location, so each
 * identity gets one office from the tenant's list, fixed by its id — the server and the
 * client agree, and a person never moves between renders. Same office list the eligibility
 * criteria offer, so a report filtered to "London" and a policy scoped to "London" mean
 * the same people.
 */
export const IDENTITY_LOCATIONS = ['Bangalore', 'Berlin', 'London', 'New York', 'Remote', 'San Francisco'] as const;

const hash = (s: string) => [...s].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);

export function identityLocation(identityId: string): string {
  return IDENTITY_LOCATIONS[hash(identityId) % IDENTITY_LOCATIONS.length];
}
