import type { UserIdentityRow } from '@/data/directory';
import { identityProfile } from '@/data/identity-profile';

/**
 * The suggestions behind the profile fields of Add and Edit User Identity: the values already
 * in use, so a typed "engineering" lands on the existing "Engineering" rather than starting a
 * second spelling. One source, so the two forms can never offer different lists.
 */
export const suggest = (values: (string | undefined)[]) =>
  Array.from(new Set(values.map((v) => v?.trim()).filter(Boolean) as string[]))
    .sort((a, b) => a.localeCompare(b))
    .map((value) => ({ value }));

/** The existing spelling of what was typed, if there is one; otherwise the text as typed. */
export const snap = (typed: string, existing: { value: string }[]) => {
  const t = typed.trim();
  return existing.find((o) => o.value.toLowerCase() === t.toLowerCase())?.value ?? t;
};

/** "Saved as …" under a field whose typed value will be stored in the spelling already in use. */
export const snapHint = (typed: string, existing: { value: string }[]) => {
  const match = snap(typed, existing);
  return typed.trim() && match !== typed.trim() ? `Saved as “${match}”, the spelling already in use.` : undefined;
};

export function identityFieldOptions(people: UserIdentityRow[]) {
  const profiles = people.map((p) => identityProfile(p.id));
  return {
    jobTitles: suggest(people.map((p) => p.jobTitle)),
    departments: suggest(people.map((p) => p.department)),
    locations: suggest(profiles.map((p) => p?.location)),
    companies: suggest(['Acme Corp', 'Acme International', 'Acme Labs', ...profiles.map((p) => p?.company)]),
  };
}
