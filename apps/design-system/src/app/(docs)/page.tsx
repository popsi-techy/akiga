import Link from 'next/link';
import { navigation, type NavItem } from '@/lib/navigation';
import { IsoStack, IsoMark } from '@/components/docs/line-art';
import { DocsBrowserProvider, BrowseLink } from '@/components/docs/DocsBrowser';

const real = (items: NavItem[]) => items.filter((i) => i.label !== 'Overview' && i.href !== '/');
const sectionOf = (title: string) => navigation.find((s) => s.title === title)!;

const OVERVIEW = real(sectionOf('Overview').items);
const FOUNDATIONS = real(sectionOf('Foundations').items);
const PATTERNS = real(sectionOf('Patterns').items);
// Every group between Foundations and Patterns is a component family (General, Overlays…).
const COMPONENT_GROUPS = navigation
  .filter((s) => !['Overview', 'Foundations', 'Patterns'].includes(s.title))
  .map((s) => ({
    title: s.title === 'Components' ? 'General' : s.title,
    items: real(s.items),
  }))
  .filter((g) => g.items.length > 0);
const COMPONENT_COUNT = COMPONENT_GROUPS.reduce((n, g) => n + g.items.length, 0);

const SCOPES = {
  overview: {
    title: 'Overview',
    groups: [{ title: 'Overview', items: OVERVIEW }],
  },
  foundations: {
    title: 'Foundations',
    groups: [{ title: 'Foundations', items: FOUNDATIONS }],
  },
  components: { title: 'Components', groups: COMPONENT_GROUPS },
  patterns: {
    title: 'Patterns',
    groups: [{ title: 'Patterns', items: PATTERNS }],
  },
};
const ALL_SCOPES = Object.values(SCOPES);

const DOORS = [
  {
    kind: 'foundations' as const,
    label: 'Foundations',
    id: 'foundations',
    meta: `${FOUNDATIONS.length} Topics`,
  },
  {
    kind: 'components' as const,
    label: 'Components',
    id: 'components',
    meta: `${COMPONENT_COUNT} Components`,
  },
  {
    kind: 'patterns' as const,
    label: 'Patterns',
    id: 'patterns',
    meta: `${PATTERNS.length} Patterns`,
  },
];

const PRINCIPLES = [
  ['Consistency over Novelty', 'One token, one component, one pattern, everywhere.'],
  ['Reuse over Reinvention', 'Extend what exists; build new only when nothing fits.'],
  ['Tokens Are the Atoms', 'Nothing visual is hardcoded.'],
];

/** One section of the index: a mono count, a title, then its links. */
function IndexSection({ id, title, meta, children }: { id: string; title: string; meta: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-20 border-t border-border-subtle py-14">
      <div className="mb-8 flex items-baseline justify-between">
        <h2 className="text-h3 font-emphasis-soft tracking-tight text-text-primary">{title}</h2>
        <span className="font-mono text-caption text-text-tertiary">{meta}</span>
      </div>
      {children}
    </section>
  );
}

// The cover and the whole index on one scroll (ADR-0084): no clicking into a section to see what is in it.
export default function Home() {
  return (
    <DocsBrowserProvider scopes={ALL_SCOPES}>
      <div className="mx-auto max-w-[960px] px-6 pb-24">
        <div className="flex flex-col items-center pb-14 pt-12 text-center">
          <IsoStack className="w-[240px]" />
          <h1 className="mt-6 text-display font-emphasis-soft tracking-tight text-text-primary">
            One System,
            <br />
            Every Screen.
          </h1>
          <p className="mt-3 text-body text-text-secondary">Components and the rules behind them.</p>
          <div className="mt-6 flex gap-2">
            <a href="#components" className="rounded-md bg-brand px-4 py-2 text-body-sm-medium text-brand-on transition-colors hover:bg-brand-hover">
              Browse Components
            </a>
            <Link
              href="/overview/visual-language"
              className="rounded-md border border-border bg-surface px-4 py-2 text-body-sm-medium text-text-primary transition-colors hover:bg-surface-hover"
            >
              Visual Language
            </Link>
          </div>
        </div>

        <div className="grid grid-cols-1 border-t border-border-subtle sm:grid-cols-3">
          {DOORS.map((d) => (
            <a
              key={d.id}
              href={`#${d.id}`}
              className="group flex flex-col items-center gap-3 border-border-subtle px-4 py-8 transition-colors hover:bg-subtle sm:border-l sm:first:border-l-0"
            >
              <span className="transition-transform duration-200 group-hover:-translate-y-0.5">
                <IsoMark kind={d.kind} />
              </span>
              <span className="text-body-strong text-text-primary">{d.label}</span>
              <span className="font-mono text-caption text-text-tertiary">{d.meta}</span>
            </a>
          ))}
        </div>

        <IndexSection id="overview" title="Overview" meta="Start Here">
          <div className="grid gap-8 sm:grid-cols-3">
            {PRINCIPLES.map(([t, d]) => (
              <div key={t}>
                <div className="text-body-sm-strong text-text-primary">{t}</div>
                <p className="mt-1 text-body-sm text-text-secondary">{d}</p>
              </div>
            ))}
          </div>
          <div className="mt-8 grid gap-x-10 sm:grid-cols-3">
            {OVERVIEW.map((i) => (
              <BrowseLink key={i.href} scope={SCOPES.overview} item={i} />
            ))}
          </div>
        </IndexSection>

        <IndexSection id="foundations" title="Foundations" meta={`${FOUNDATIONS.length} Topics`}>
          <div className="grid gap-x-10 sm:grid-cols-3">
            {FOUNDATIONS.map((i) => (
              <BrowseLink key={i.href} scope={SCOPES.foundations} item={i} />
            ))}
          </div>
        </IndexSection>

        <IndexSection id="components" title="Components" meta={`${COMPONENT_COUNT} Components`}>
          <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {COMPONENT_GROUPS.map((g) => (
              <div key={g.title}>
                <div className="mb-2 font-mono text-caption text-text-tertiary">{g.title.toLowerCase()}</div>
                {g.items.map((i) => (
                  <BrowseLink key={i.href} scope={SCOPES.components} item={i} />
                ))}
              </div>
            ))}
          </div>
        </IndexSection>

        <IndexSection id="patterns" title="Patterns" meta={`${PATTERNS.length} Patterns`}>
          <div className="grid gap-x-10 sm:grid-cols-3">
            {PATTERNS.map((i) => (
              <BrowseLink key={i.href} scope={SCOPES.patterns} item={i} />
            ))}
          </div>
        </IndexSection>
      </div>
    </DocsBrowserProvider>
  );
}
