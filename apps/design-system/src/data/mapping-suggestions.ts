import { ALL_IGA_ATTRIBUTES } from './connection-events';

/**
 * Suggested attribute mappings, read off an API call's test response.
 *
 * Mock service: the rules below stand in for the backend's suggestion endpoint, behind the
 * same async shape, so the drawer does not change when the real one lands.
 */
export interface MappingSuggestion {
  id: string;
  igaAttribute: string;
  igaLabel: string;
  applicationField: string;
  /** Where the field sits in the response, e.g. `users[].email`. */
  path: string;
  sample: string;
  /** 0–100. */
  confidence: number;
  reason: string;
}

export interface SuggestionContext {
  records: readonly Record<string, unknown>[];
  recordsKey: string;
  /** IGA attributes already mapped — never suggested again. */
  exclude: string[];
}

interface Candidate {
  field: string;
  confidence: number;
  reason: string;
}

const RULES: { iga: string; candidates: Candidate[] }[] = [
  {
    iga: 'externalId',
    candidates: [
      { field: 'id', confidence: 97, reason: 'Unique on every record, so the product can match on it.' },
      { field: 'externalId', confidence: 84, reason: 'Named like the attribute and unique on every record.' },
    ],
  },
  {
    iga: 'email',
    candidates: [
      { field: 'email', confidence: 99, reason: 'Same name, and every value is an email address.' },
      { field: 'mail', confidence: 97, reason: 'Every value is an email address.' },
      { field: 'userName', confidence: 81, reason: 'Every value is an email address, though the name differs.' },
    ],
  },
  {
    iga: 'firstName',
    candidates: [
      { field: 'firstName', confidence: 99, reason: 'Same name, and values are first names.' },
      { field: 'givenName', confidence: 96, reason: 'Given name is the standard field for a first name.' },
      { field: 'displayName', confidence: 52, reason: 'Starts with the first name, but includes the last name too.' },
    ],
  },
  {
    iga: 'lastName',
    candidates: [
      { field: 'lastName', confidence: 99, reason: 'Same name, and values are last names.' },
      { field: 'familyName', confidence: 96, reason: 'Family name is the standard field for a last name.' },
    ],
  },
  {
    iga: 'displayName',
    candidates: [
      { field: 'displayName', confidence: 99, reason: 'Same name, and values are full names.' },
      { field: 'userName', confidence: 58, reason: 'Unique per person, but not a readable name.' },
    ],
  },
  {
    iga: 'jobTitle',
    candidates: [
      { field: 'jobTitle', confidence: 99, reason: 'Same name, and values are job titles.' },
      { field: 'title', confidence: 92, reason: 'Values read as job titles.' },
    ],
  },
  {
    iga: 'department',
    candidates: [{ field: 'department', confidence: 99, reason: 'Same name, and values are team names.' }],
  },
  {
    iga: 'status',
    candidates: [
      { field: 'status', confidence: 95, reason: 'Same name, and values are account states.' },
      { field: 'active', confidence: 74, reason: 'A true/false flag. True reads as Active.' },
    ],
  },
  {
    iga: 'employeeId',
    candidates: [
      { field: 'employeeNumber', confidence: 95, reason: 'Values look like HR employee numbers.' },
      { field: 'externalId', confidence: 66, reason: 'Unique per person and looks like an HR number, but the name does not say so.' },
    ],
  },
];

const LATENCY_MS = 900;
const wait = () => new Promise((resolve) => setTimeout(resolve, LATENCY_MS));

const labelOf = (iga: string) => ALL_IGA_ATTRIBUTES.find((a) => a.value === iga)?.label ?? iga;

function sampleOf(records: SuggestionContext['records'], field: string) {
  return records
    .slice(0, 2)
    .map((r) => r[field])
    .filter((v) => v !== undefined)
    .map((v) => (typeof v === 'string' ? `"${v}"` : String(v)))
    .join(', ');
}

/** The rule's candidates that exist in the response, best first. */
function candidatesFor(iga: string, ctx: SuggestionContext): Candidate[] {
  const present = new Set(ctx.records.flatMap((r) => Object.keys(r)));
  const rule = RULES.find((r) => r.iga === iga);
  return (rule?.candidates ?? [])
    .filter((c) => present.has(c.field))
    .sort((a, b) => b.confidence - a.confidence);
}

function toSuggestion(iga: string, c: Candidate, ctx: SuggestionContext): MappingSuggestion {
  return {
    id: `sug-${iga}-${c.field}-${Math.random().toString(36).slice(2, 7)}`,
    igaAttribute: iga,
    igaLabel: labelOf(iga),
    applicationField: c.field,
    path: `${ctx.recordsKey}[].${c.field}`,
    sample: sampleOf(ctx.records, c.field),
    confidence: c.confidence,
    reason: c.reason,
  };
}

/** One suggestion per IGA attribute that is not mapped yet, most confident first. */
export async function generateMappingSuggestions(ctx: SuggestionContext): Promise<MappingSuggestion[]> {
  await wait();
  const excluded = new Set(ctx.exclude);
  return RULES.filter((r) => !excluded.has(r.iga))
    .map((r) => {
      const best = candidatesFor(r.iga, ctx)[0];
      return best ? toSuggestion(r.iga, best, ctx) : null;
    })
    .filter((s): s is MappingSuggestion => s !== null)
    .sort((a, b) => b.confidence - a.confidence);
}

/** The next-best field for the same IGA attribute, or null when nothing else fits. */
export async function regenerateMappingSuggestion(
  current: MappingSuggestion,
  ctx: SuggestionContext,
): Promise<MappingSuggestion | null> {
  await wait();
  const list = candidatesFor(current.igaAttribute, ctx);
  if (list.length < 2) return null;
  const at = list.findIndex((c) => c.field === current.applicationField);
  const next = list[(at + 1) % list.length];
  return toSuggestion(current.igaAttribute, next, ctx);
}
