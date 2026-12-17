'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { HoverCard, InfoTip } from '@ds/components';
import type { AssignmentMethod } from '@/data/assignment-method';

/** What the Assignment Method column sorts by and shows: the method, or that there are several. */
export const assignmentMethodLabel = (methods: AssignmentMethod[]) =>
  methods.length > 1 ? `Multiple Methods (${methods.length})` : (methods[0]?.label ?? '');

/**
 * The Assignment Method value: short text, and a ⓘ that says how it was given. With several
 * methods the ⓘ lists them on hover, or, where `onViewAll` is given, opens them in a drawer
 * (link blue, since it opens something: ADR-0048).
 */
export function AssignmentMethodCell({ methods, subject, onViewAll }: { methods: AssignmentMethod[]; subject: string; onViewAll?: () => void }) {
  if (!methods.length) return null;
  const several = methods.length > 1;
  return (
    <span className="flex min-w-0 items-center gap-1 text-body-sm text-text-primary">
      <span className="min-w-0 truncate">{assignmentMethodLabel(methods)}</span>
      {several && onViewAll ? (
        <button
          type="button"
          aria-label={`View the ${methods.length} assignment methods of ${subject}`}
          onClick={(e) => {
            e.stopPropagation();
            onViewAll();
          }}
          className="inline-grid shrink-0 place-items-center rounded-full text-text-link transition-colors hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
        >
          <InfoOutlined sx={{ fontSize: 14 }} />
        </button>
      ) : (
        <InfoTip
          label={`How ${subject} was assigned. ${methods.map((m) => m.explanation).join(' ')}`}
          content={
            <HoverCard title={several ? 'Assignment Methods' : methods[0].label}>
              {several ? (
                <ul className="flex flex-col gap-2.5">
                  {methods.map((m) => (
                    <li key={m.explanation}>
                      <p className="text-body-sm-medium text-text-primary">{m.label}</p>
                      <p className="text-body-sm text-text-secondary">{m.explanation}</p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="text-body-sm text-text-secondary">{methods[0].explanation}</p>
              )}
            </HoverCard>
          }
        />
      )}
    </span>
  );
}
