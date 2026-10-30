/**
 * The note under an email field when what was typed differs from what will be stored.
 *
 * The product says "Note: This email will be saved in lowercase format." under every email,
 * always, before anything is typed. This says it only when it matters, and shows the exact
 * address that will be saved, so nobody has to picture the conversion.
 */
export function lowercaseEmailNote(email: string): string | undefined {
  const typed = email.trim();
  return typed && typed !== typed.toLowerCase() ? `Saved in lowercase as ${typed.toLowerCase()}.` : undefined;
}
