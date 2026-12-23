'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import AccountTreeOutlined from '@mui/icons-material/AccountTreeOutlined';
import NoteAddOutlined from '@mui/icons-material/NoteAddOutlined';
import PublicOutlined from '@mui/icons-material/PublicOutlined';
import SearchOutlined from '@mui/icons-material/SearchOutlined';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import { Button, Card, CatalogCard, Dialog, Input, NavList, StatusChip, useToast } from '@ds/components';
import { AtmosphericBackground } from '@/components/atmosphere/AtmosphericBackground';
import { activateTypeForm, getIdentityType, listIdentityTypes, onboardingFormOf, type IdentityType } from '@/data/external-onboarding';
import {
  PREBUILT_FORMS,
  activeVersion,
  draftVersion,
  nextVersionNumber,
  STANDARD_FORM_ID,
  prebuiltFormFor,
  questionFields,
  saveFormDraft,
  startTypeForm,
  type FormField,
} from '@/data/onboarding-forms';
import { FormPreviewModal } from './FormPreviewModal';
import { formActivation, newFormHref, typeHref } from './labels';

type Category = 'blank' | 'prebuilt' | 'types';
const CATEGORIES: { id: Category; label: string; heading: string }[] = [
  { id: 'blank', label: 'Blank', heading: 'Start blank' },
  { id: 'prebuilt', label: 'Prebuilt', heading: 'Use a prebuilt form' },
  { id: 'types', label: 'Other Identity Types', heading: 'Copy from another identity type' },
];

interface Entry {
  id: string;
  category: Category;
  chip: React.ReactNode;
  title: string;
  description: string;
  actionLabel: string;
  /** The form it starts from. Null for a blank one. */
  source: { description: string; fields: FormField[] } | null;
}

/** "4 fields: Staffing Agency, …", after what the form is for. */
const describe = (summary: string, fields: FormField[]) => {
  const asked = questionFields(fields);
  return [summary, asked.length ? `${asked.length} ${asked.length === 1 ? 'field' : 'fields'}: ${asked.map((f) => f.label).join(', ')}.` : ''].filter(Boolean).join(' ');
};

function entriesFor(type: IdentityType): Entry[] {
  const suggested = prebuiltFormFor(type.name).id;
  // The form for this kind of person first. The Standard one is the blank card.
  const prebuilt = PREBUILT_FORMS.filter((f) => f.id !== STANDARD_FORM_ID).sort((a, b) => Number(b.id === suggested) - Number(a.id === suggested));
  return [
    {
      id: 'blank',
      category: 'blank',
      chip: <StatusChip intent="neutral" label="Blank" icon={<NoteAddOutlined />} />,
      title: 'Blank Form',
      description: 'Only what every request asks. Add your own fields in the builder.',
      actionLabel: 'Start Blank',
      source: null,
    },
    ...prebuilt.map<Entry>((f) => ({
      id: f.id,
      category: 'prebuilt',
      chip: <StatusChip intent="info" label="Prebuilt" icon={<PublicOutlined />} />,
      title: f.name,
      description: describe(f.description, f.fields),
      actionLabel: 'Use Form',
      source: { description: f.description, fields: f.fields },
    })),
    ...listIdentityTypes()
      .filter((t) => t.id !== type.id && t.identityClass === 'external')
      .flatMap<Entry>((t) => {
        const form = onboardingFormOf(t);
        const live = form && activeVersion(form);
        // A System version is one of the prebuilt cards above.
        if (!live || live.system) return [];
        return [
          {
            id: t.id,
            category: 'types',
            chip: <StatusChip intent="caution" label={t.name} icon={<AccountTreeOutlined />} />,
            title: `${t.name}, Version ${live.number}`,
            description: describe('', live.fields),
            actionLabel: 'Copy Form',
            source: { description: `What ${t.name} requests ask today.`, fields: live.fields },
          },
        ];
      }),
  ];
}

/**
 * What a new type's form starts from, as the second step of adding it. A prebuilt form becomes
 * Version 1; one copied from another type becomes Version 2 on top of it. Either way it is a Draft and
 * opens in the builder; the eye shows a form first, where it can also be used as it is.
 */
export function FormTemplateGallery({ typeId }: { typeId: string }) {
  const router = useRouter();
  const toast = useToast();
  const [type] = React.useState(() => getIdentityType(typeId));
  const entries = React.useMemo(() => (type ? entriesFor(type) : []), [type]);
  const [preview, setPreview] = React.useState<Entry | null>(null);
  // Used as it is from the preview, waiting for a yes.
  const [using, setUsing] = React.useState<Entry | null>(null);
  const [query, setQuery] = React.useState('');
  const [active, setActive] = React.useState<Category>('blank');
  const scroller = React.useRef<HTMLDivElement>(null);
  const sections = React.useRef(new Map<Category, HTMLElement>());
  if (!type) return null;

  // A form copied from a type, or chosen after a version went live, lands on the next number.
  const before = onboardingFormOf(type);
  const used = before?.versions.some((v) => v.activatedAt) ? before : null;
  const nextNumber = (e: Entry) => (used ? (draftVersion(used)?.number ?? nextVersionNumber(used)) : e.category === 'types' ? 2 : 1);
  const activation = using && formActivation(type, nextNumber(using), before ? activeVersion(before)?.number : undefined);

  const pick = (e: Entry) => {
    const started = startTypeForm(type.id, e.category === 'prebuilt' ? e.id : e.category === 'blank' ? STANDARD_FORM_ID : type.globalFormId);
    // Copied from another type, or chosen again after a version went live.
    if (e.category === 'types' || !started) saveFormDraft(type.id, e.source?.fields ?? []);
  };
  const edit = (e: Entry) => {
    pick(e);
    router.push(newFormHref(type.id));
  };
  /** As it is: live at once, without a stop in the builder. */
  const use = (e: Entry) => {
    pick(e);
    const form = onboardingFormOf(type);
    const draft = form && draftVersion(form);
    const said = draft && formActivation(type, draft.number).done;
    if (draft) activateTypeForm(type.id, draft.id);
    toast.success(said ?? 'Onboarding form added.');
    router.push(typeHref(type.id, 'form'));
  };

  const q = query.trim().toLowerCase();
  const matches = entries.filter((e) => !q || e.title.toLowerCase().includes(q) || e.description.toLowerCase().includes(q));
  const inCategory = (c: Category) => matches.filter((e) => e.category === c);
  const categories = CATEGORIES.filter((c) => entries.some((e) => e.category === c.id));
  const visible = categories.filter((c) => inCategory(c.id).length > 0);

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
            <h1 className="text-balance text-h3 text-text-primary">
              Select and edit the onboarding form for {type.name}
            </h1>
            <div className="mt-3 w-full max-w-xl">
              <Input
                placeholder="Search forms e.g. Contractor"
                aria-label="Search Forms"
                size="md"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                startAdornment={<SearchOutlined sx={{ fontSize: 18 }} />}
              />
            </div>
            <p className="mt-2.5 text-body-sm text-text-secondary">
              The form you select opens in the builder, where you can edit and activate it.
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
              items={categories.map((c) => ({ id: c.id, label: c.label, count: inCategory(c.id).length }))}
            />
          </Card>

          <div ref={scroller} className="ds-scroll min-h-0 min-w-0 flex-1 overflow-y-auto">
            {matches.length === 0 ? (
              <p className="text-body-sm text-text-secondary">Nothing matches “{query.trim()}”. Clear the search to see every form.</p>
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
                          title={e.title}
                          description={e.description}
                          tags={e.chip}
                          actionLabel={e.actionLabel}
                          onSelect={() => edit(e)}
                          secondaryAction={
                            e.source
                              ? { label: 'Preview', icon: <VisibilityOutlined />, iconOnly: true, ariaLabel: `Preview ${e.title}`, onClick: () => setPreview(e) }
                              : undefined
                          }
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

      <FormPreviewModal
        form={preview?.source ? { id: preview.id, name: preview.title, ...preview.source } : null}
        typeName={type.name}
        onClose={() => setPreview(null)}
        footer={
          preview && (
            <>
              <Button variant="secondary" onClick={() => {
                  setUsing(preview);
                  setPreview(null);
                }}>
                Use This Form
              </Button>
              <Button onClick={() => edit(preview)}>Edit and Use</Button>
            </>
          )
        }
      />

      <Dialog
        open={using !== null}
        onClose={() => setUsing(null)}
        title={activation?.title ?? ''}
        confirmLabel="Activate"
        onConfirm={() => using && use(using)}
      >
        {activation?.body}
      </Dialog>
    </>
  );
}
