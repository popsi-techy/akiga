"use client";

import * as React from "react";
import { StatusChip, TextAction } from "@ds/components";

/**
 * The requester's justification as a quiet inset: an overline label (with the catalog reason
 * when one was picked) over the text, folded past 220 characters. Shared by the reviewer's
 * request page and the end user's finished request.
 */
export function JustificationInset({
  text,
  reason,
}: {
  text: string;
  reason?: string;
}) {
  const [expanded, setExpanded] = React.useState(false);
  const long = text.length > 220;
  const shown = long && !expanded ? `${text.slice(0, 220).trim()}…` : text;

  return (
    <div className="rounded-md border border-border-faint bg-subtle px-2.5 py-2">
      {/* `text-overline`, not `text-micro`: at 10px the label was smaller than anything
          else on the page and read as a caption on the paragraph rather than a heading
          over it. */}
      {/* The catalog reason is a picked value, not part of the label: a chip beside it. */}
      <div className="flex items-center gap-2">
        <span className="text-overline uppercase text-text-secondary">Justification</span>
        {reason && <StatusChip intent="neutral" dot={false} label={reason} />}
      </div>
      <p className="mt-1 text-body leading-relaxed text-text-primary">
        {shown || "—"}
      </p>
      {long && (
        <div className="mt-1">
          <TextAction
            expanded={expanded}
            onClick={() => setExpanded((v) => !v)}
          >
            {expanded ? "Show Less" : "Read More"}
          </TextAction>
        </div>
      )}
    </div>
  );
}
