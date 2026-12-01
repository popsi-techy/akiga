'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import EmailOutlined from '@mui/icons-material/EmailOutlined';
import { Input } from '@ds/components';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { BaseEmailTemplatePreview } from '@/components/product/email-templates';
import { listEmailTemplates, type EmailTemplate } from '@/data/email-templates';

export function EmailTemplatesWorkspace({ initialSelectedId }: { initialSelectedId?: string }) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [templates, setTemplates] = React.useState<EmailTemplate[]>([]);
  const [loaded, setLoaded] = React.useState(false);
  const [subjects, setSubjects] = React.useState<Record<string, string>>({});

  useSetBreadcrumbs([{ label: 'Email Templates' }]);

  React.useEffect(() => {
    const t = window.setTimeout(() => {
      setTemplates(listEmailTemplates());
      setLoaded(true);
    }, 120);
    return () => window.clearTimeout(t);
  }, []);

  React.useEffect(() => {
    if (!loaded) return;
    setSubjects((prev) => {
      const next = { ...prev };
      for (const t of templates) {
        if (next[t.id] === undefined) next[t.id] = t.subjectLine;
      }
      return next;
    });
  }, [loaded, templates]);

  const requestedId = initialSelectedId ?? searchParams.get('template') ?? undefined;
  const selectedId = React.useMemo(() => {
    if (requestedId && templates.some((t) => t.id === requestedId)) return requestedId;
    return templates[0]?.id ?? null;
  }, [requestedId, templates]);

  const selected = templates.find((t) => t.id === selectedId) ?? null;

  React.useEffect(() => {
    if (!selectedId || requestedId === selectedId) return;
    router.replace(`/iga/email-templates?template=${selectedId}`, { scroll: false });
  }, [requestedId, router, selectedId]);

  return (
    <div className="ds-bleed-x -mt-6 -mb-6 flex h-[calc(100%+var(--ds-space-12))] min-h-0 flex-col">
      <div className="flex min-h-0 flex-1">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col bg-surface">
          {selected ? (
            <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">
              <div className="border-b border-border px-6 py-4">
                <h2 className="text-h5 text-text-primary">{selected.name}</h2>
                <div className="mt-3 max-w-xl">
                  <Input
                    label="Subject Line"
                    value={subjects[selected.id] ?? selected.subjectLine}
                    onChange={(e) =>
                      setSubjects((prev) => ({ ...prev, [selected.id]: e.target.value }))
                    }
                    placeholder="Enter a subject line e.g. Your access request was approved"
                  />
                </div>
              </div>
              <BaseEmailTemplatePreview content={selected.content} />
            </div>
          ) : (
            <div className="flex flex-1 flex-col items-center justify-center gap-2 p-8 text-center">
              <span className="grid h-11 w-11 place-items-center rounded-full bg-subtle text-icon">
                <EmailOutlined sx={{ fontSize: 22 }} />
              </span>
              <p className="text-body-sm-strong text-text-primary">Select a Template</p>
              <p className="max-w-xs text-body-sm text-text-secondary">
                Choose a template from the sidebar to preview how it will look in recipients&apos; inboxes.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
