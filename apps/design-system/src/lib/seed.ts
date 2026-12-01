/**
 * A stable number from a string (FNV-1a): the prototype's seeded data uses it so that whatever is
 * derived from an id — a reviewer's progress, a task's outcome — is the same on every reload.
 */
export function seedOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
