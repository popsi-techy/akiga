'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import BadgeOutlined from '@mui/icons-material/BadgeOutlined';
import NoteAddOutlined from '@mui/icons-material/NoteAddOutlined';
import { Card, CatalogCard, Input, NavList, StatusChip } from '@ds/components';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import { AtmosphericBackground } from '@/components/atmosphere/AtmosphericBackground';
import { FORM_TEMPLATES, listOnboardingForms, type FormTemplate, questionFields } from '@/data/onboarding-forms';
import { FormDetailsDrawer } from './FormDetailsDrawer';
import { formEditHref } from './labels';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const today = (d = new Date()) => `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;

/** A name that is not taken yet: the template's own, or with today's date, like a workflow draft. */
function startingName(template: FormTemplate | null) {
  if (!template) return `New Form ${listOnboardingForms().filter((f) => /^New Form/i.test(f.name)).length + 1}`;
  const taken = listOnboardingForms().some((f) => f.name.toLowerCase() === template.name.toLowerCase());
  return taken ? `${template.name} - ${today()}` : template.name;
}

/**
 * Create Form, the same way as a new workflow: pick a starting point, name it, and the builder
 * opens on its first draft. Blank starts with only what every request asks.
 */
type Category = 'basic' | 'contractor';
const CATEGORIES: { id: Category; label: string; heading: string }[] = [
  { id: 'basic', label: 'Basic', heading: 'Basic templates' },
  { id: 'contractor', label: 'Contractor', heading: 'Contractor templates' },
];

type Entry = {
  id: string;
  category: Category;
  chip: React.ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  template: FormTemplate | null;
};

const ENTRIES: Entry[] = [
  {
    id: 'blank',
    category: 'basic',
    chip: <StatusChip intent="neutral" label="Blank" icon={<NoteAddOutlined />} />,
    title: 'Blank Form',
    description: 'Only what every request asks. Add your own fields.',
    actionLabel: 'Start Blank',
    template: null,
  },
  ...FORM_TEMPLATES.map<Entry>((t) => ({
    id: t.id,
    category: 'contractor',
    chip: <StatusChip intent="caution" label={t.audience} icon={<BadgeOutlined />} />,
    title: t.name,
    description: `${t.summary} ${questionFields(t.fields).length} fields: ${questionFields(t.fields).map((f) => f.label).join(', ')}.`,
    actionLabel: 'Use Template',
    template: t,
  })),
];

/**
 * Create Form, the same way as a new workflow: search or pick a category on the left, choose a
 * starting point, name it, and the builder opens on its first draft.
 */
export function FormTemplateGallery() {
  const router = useRouter();
  const [picked, setPicked] = React.useState<{ template: FormTemplate | null; name: string } | null>(null);
  const pick = (template: FormTemplate | null) => setPicked({ template, name: startingName(template) });
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState<Category>('basic');
  const scroller = React.useRef<HTMLDivElement>(null);
  const sections = React.useRef(new Map<Category, HTMLElement>());

  const q = query.trim().toLowerCase();
  const matches = ENTRIES.filter((e) => !q || e.title.toLowerCase().includes(q) || e.description.toLowerCase().includes(q));
  const inCategory = (c: Category) => matches.filter((e) => e.category === c);
  const visible = CATEGORIES.filter((c) => inCategory(c.id).length > 0);

  const jumpTo = (c: Category) => {
    setActive(c);
    const el = sections.current.get(c);
    const box = scroller.current;
    if (el && box) box.scrollTo({ top: el.offsetTop - box.offsetTop, behavior: 'smooth' });
  };

  return (
    <>
      <div className="flex h-full min-h-0 flex-col">
        <header className="relative shrink-0 overflow-hidden border-b border-border px-6 py-7">
          <AtmosphericBackground />
          <div className="relative mx-auto flex w-full max-w-2xl flex-col items-center text-center">
            <h1 className="text-balance text-h3 text-text-primary">Start a form from a template</h1>
            <div className="mt-3 w-full max-w-xl">
              <Input
                placeholder="Search templates e.g. Contractor"
                aria-label="Search Templates"
                size="md"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <p className="mt-2.5 text-body-sm text-text-secondary">
              A template fills in the first draft. Change any field in the builder before you activate it.
            </p>
          </div>
        </header>

        <div className="flex min-h-0 min-w-0 flex-1 gap-5 px-6 py-5">
          <Card variant="flat" padding="sm" className="w-56 shrink-0">
            <h2 className="mb-3 px-1 text-overline uppercase text-text-tertiary">Categories</h2>
            <NavList
              ariaLabel="Categories"
              value={active}
              onChange={(id) => jumpTo(id as Category)}
              items={CATEGORIES.map((c) => ({ id: c.id, label: c.label, count: inCategory(c.id).length }))}
            />
          </Card>

          <div ref={scroller} className="ds-scroll min-h-0 min-w-0 flex-1 overflow-y-auto">
            {matches.length === 0 ? (
              <p className="text-body-sm text-text-secondary">Nothing matches “{query.trim()}”. Clear the search to see every template.</p>
            ) : (
              <div className="flex flex-col gap-8">
                {visible.map((c) => (
                  <section
                    key={c.id}
                    ref={(el) => {
                      if (el) sections.current.set(c.id, el);
                      else sections.current.delete(c.id);
                    }}
                  >
                    <h2 className="text-h5 text-text-primary">{c.heading}</h2>
                    <div className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                      {inCategory(c.id).map((e) => (
                        // Compact, like the application catalog: the whole card picks it, an arrow says so.
                        <CatalogCard
                          key={e.id}
                          density="compact"
                          actionIconOnly
                          media={e.chip}
                          title={e.title}
                          description={e.description}
                          actionLabel={e.actionLabel}
                          onSelect={() => pick(e.template)}
                        />
                      ))}
                    </div>
                  </section>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <FormDetailsDrawer
        open={picked !== null}
        template={picked?.template}
        initialName={picked?.name}
        onClose={() => setPicked(null)}
        onSaved={(id) => router.push(formEditHref(id))}
      />
    </>
  );
}
