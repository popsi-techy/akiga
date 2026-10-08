/**
 * Reporting lines — who each employee reports to.
 *
 * The identity seed carries department and job title but not a manager, so the lines live
 * here until an HR source supplies them. Scoped to the Manager Reports report section for
 * now: nothing else (certification reviewers, eligibility) reads it yet.
 *
 * Employees only. An external has a sponsor, not a manager — a different relationship with
 * its own field on the identity — so externals never appear as anyone's report.
 */
const REPORTS_TO: Record<string, string> = {
  // Priya Sharma — Engineering Manager, with platform and IT under her.
  'o-liam': 'o-priya',
  'o-frank': 'o-priya',
  'o-nathan': 'o-priya',
  'o-marcus': 'o-priya',
  'o-henry': 'o-priya',
  // Hana Kim — Finance Manager.
  'o-bob': 'o-hana',
  // Sofia Rossi — Product Manager, with the customer-facing teams.
  'o-daniel': 'o-sofia',
  'o-grace': 'o-sofia',
  // Emily Davis — HR Manager, with risk and compliance.
  'o-catherine': 'o-emily',
  'o-olivia': 'o-emily',
};

/** The identity this employee reports to, or null for the top of a line (and for externals). */
export function managerIdOf(identityId: string): string | null {
  return REPORTS_TO[identityId] ?? null;
}

/** Every identity that has at least one direct report. */
export function managerIds(): string[] {
  return Array.from(new Set(Object.values(REPORTS_TO)));
}
