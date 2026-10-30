/**
 * Potential owners of an app account: the user identities whose email or name match the
 * account's, each with how sure the match is and what it matched on — the "Potential Matched
 * Identities" view of Link User Identity, as the product's correlation shows it.
 *
 * Strategies, strongest first. Only the best one counts per identity.
 * - Email — the account's email is the identity's email.
 * - Email Prefix — same mailbox name, different domain (a contractor alias, an old domain).
 * - Username Pattern — the account name is how the identity's name is usually written as a
 *   login: first.last, firstlast, flast, first-l, first.
 */

export type MatchStrategy = 'Email' | 'Email Prefix' | 'Username Pattern';

export interface IdentityMatch {
  identityId: string;
  confidence: number;
  strategy: MatchStrategy;
  /** The account's value that matched. */
  value: string;
}

const localPart = (email: string) => email.toLowerCase().split('@')[0] ?? '';
const clean = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '');

/** The usual login spellings of a person's name, most specific first. */
function loginForms(name: string): string[] {
  const [first = '', ...rest] = name.toLowerCase().split(/\s+/);
  const last = rest[rest.length - 1] ?? '';
  if (!first || !last) return [clean(first)];
  return [`${first}${last}`, `${first[0]}${last}`, `${first}${last[0]}`, `${last}${first[0]}`, first].map(clean);
}

export function potentialMatches(
  account: { accountName: string; email: string },
  identities: { id: string; name: string; email: string }[],
): IdentityMatch[] {
  const accEmail = account.email.trim().toLowerCase();
  const accLocal = accEmail ? localPart(accEmail) : '';
  const accName = clean(account.accountName.split('@')[0] ?? '');

  const out: IdentityMatch[] = [];
  for (const p of identities) {
    const email = p.email.toLowerCase();
    let m: IdentityMatch | null = null;
    if (accEmail && accEmail === email) {
      m = { identityId: p.id, confidence: 98, strategy: 'Email', value: account.email };
    } else if (accLocal && accLocal === localPart(email)) {
      m = { identityId: p.id, confidence: 85, strategy: 'Email Prefix', value: account.email };
    } else if (accName) {
      const forms = loginForms(p.name);
      const i = forms.findIndex((f) => f.length > 2 && (accName === f || accName === clean(localPart(email))));
      // first.last / firstlast is near-certain; initials and a bare first name less so.
      if (i >= 0) m = { identityId: p.id, confidence: [80, 72, 68, 64, 52][i] ?? 52, strategy: 'Username Pattern', value: account.accountName };
    }
    if (m) out.push(m);
  }
  return out.sort((a, b) => b.confidence - a.confidence);
}
