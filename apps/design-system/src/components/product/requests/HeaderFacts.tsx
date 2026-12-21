"use client";

import * as React from "react";

export interface HeaderFact {
  /** Lead-in in the sentence, e.g. "Requested by". */
  label: string;
  value: React.ReactNode;
}

/**
 * The facts under a request's title, read as one line: "Requested by Amelia Ford · Requested
 * for Self · Submitted Dec 14, 2026". Shared by the admin request page and the end user's
 * finished request, so both headers say who, for whom and when the same way.
 */
export function HeaderFacts({ facts }: { facts: HeaderFact[] }) {
  return (
    <span className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
      {facts.map((f, i) => (
        <React.Fragment key={f.label}>
          {i > 0 && (
            <span aria-hidden className="text-text-tertiary">
              ·
            </span>
          )}
          <span>
            {f.label} <span className="text-text-primary">{f.value}</span>
          </span>
        </React.Fragment>
      ))}
    </span>
  );
}
