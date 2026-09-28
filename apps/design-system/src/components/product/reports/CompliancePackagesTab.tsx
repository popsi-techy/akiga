'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import ArrowForward from '@mui/icons-material/ArrowForward';
import { StatusChip } from '@ds/components';
import {
  COMPLIANCE_FRAMEWORKS,
  clausesForFramework,
  sealOutcome,
  type ComplianceFramework,
} from '@/data/reports';
import { ReportStateChip } from './ReportStateChip';

/**
 * The frameworks this tenant can produce a sealed package for.
 *
 * The live card leads with readiness, not with a description. This is where the hub's
 * "compliance readiness" number went when the KPI strip came off the landing page — and it
 * is better here than it was there, because on the landing page it was a figure with
 * nowhere to go, while on the card it is the reason you click the card.
 *
 * Built from a bordered panel rather than `NavCard`: a NavCard carries a title, a
 * description and tags, and readiness needs a bar and two states beside it. The frameworks
 * still to come stay on the quieter treatment — they have nothing to report yet, and a
 * greyed-out coverage bar reading zero would say "nothing is evidenced" when the truth is
 * "we have not built this".
 *
 * A live card also says how it is **produced**. Readiness without a cadence is a screen;
 * readiness with one is an artefact that will be sealed and mailed on a date. The cadence
 * is a fact on the card; changing it is the Schedules page.
 */
export function CompliancePackagesTab({
  frameworks = COMPLIANCE_FRAMEWORKS,
}: {
  frameworks?: ComplianceFramework[];
}) {
  const router = useRouter();

  if (frameworks.length === 0) {
    return (
      <p className="rounded-xl border border-border bg-surface px-6 py-10 text-center text-body-sm text-text-secondary">
        No frameworks are catalogued yet.
      </p>
    );
  }

  return (
    /* No lead-in sentence. "Choose a framework to see what a sealed evidence package would
       contain" described the cards directly beneath it, which are three cards, each named,
       each with an arrow — the instruction was the only thing on the tab that did not tell
       the reader something they could not already see. */
    <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="grid gap-4 sm:grid-cols-2">
        {frameworks.map((f) =>
          f.href ? (
            <LiveFramework key={f.id} framework={f} onOpen={() => router.push(f.href as string)} />
          ) : (
            <ComingSoonFramework key={f.id} framework={f} />
          ),
        )}
      </div>
    </div>
  );
}

function LiveFramework({ framework, onOpen }: { framework: ComplianceFramework; onOpen: () => void }) {
  const clauses = clausesForFramework(framework.id);
  const outcome = sealOutcome(clauses);

  return (
    <button
      type="button"
      onClick={onOpen}
      className="group flex h-full flex-col rounded-xl border border-border bg-surface p-5 text-left transition-colors hover:border-border-strong focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="min-w-0 text-body-strong text-text-primary">{framework.name}</h3>
        <span className="shrink-0 text-icon-subtle transition-colors group-hover:text-text-primary">
          <ArrowForward sx={{ fontSize: 18 }} />
        </span>
      </div>

      <p className="mt-2 flex-1 text-body-sm text-text-secondary">{framework.description}</p>

      {/* State and the version — the seal detail lives on the framework page. */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <ReportStateChip state={outcome} />
        <StatusChip intent="info" dot={false} label={framework.version} />
      </div>
    </button>
  );
}

function ComingSoonFramework({ framework }: { framework: ComplianceFramework }) {
  return (
    <div className="flex h-full flex-col rounded-xl border border-border-subtle bg-surface p-5">
      <h3 className="min-w-0 text-body-strong text-text-tertiary">{framework.name}</h3>
      <p className="mt-2 flex-1 text-body-sm text-text-tertiary">{framework.description}</p>
      <div className="mt-4 flex flex-wrap items-center gap-1.5">
        <StatusChip intent="info" dot={false} label={framework.version} />
        <StatusChip intent="neutral" label="Coming soon" />
      </div>
    </div>
  );
}
