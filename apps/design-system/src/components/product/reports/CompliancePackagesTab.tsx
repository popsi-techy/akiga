'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { NavCard, StatusChip } from '@ds/components';
import {
  COMPLIANCE_FRAMEWORKS,
  clausesForFramework,
  sealOutcome,
  type ComplianceFramework,
} from '@/data/reports';
import { ReportStateChip } from './ReportStateChip';
import { reportEvidence } from '@/data/report-registers';
import { periodByValue } from './useSealPackage';

/**
 * The frameworks this tenant can produce a sealed package for.
 *
 * Live cards use `NavCard` like the operational registers tab — same density, arrow, and
 * tag row — with `tagSlot` for seal readiness (domain-mapped intent) beside the framework
 * version. Frameworks not built yet stay `disabled` so the grid keeps its shape without
 * inviting a dead click.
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
        No frameworks are cataloged yet.
      </p>
    );
  }

  return (
    <div className="ds-scroll min-h-0 flex-1 overflow-y-auto">
      <div className="grid gap-4 sm:grid-cols-2">
        {frameworks.map((f) =>
          f.href ? (
            <React.Fragment key={f.id}>
              <LiveFramework framework={f} onOpen={() => router.push(f.href as string)} />
            </React.Fragment>
          ) : (
            <NavCard
              key={f.id}
              title={f.name}
              description={f.description}
              tags={[f.version, 'Coming soon']}
              disabled
            />
          ),
        )}
      </div>
    </div>
  );
}

function LiveFramework({
  framework,
  clausesFrom,
  onOpen,
}: {
  framework: ComplianceFramework;
  /** The framework whose clauses decide readiness, when the card is another view of it. */
  clausesFrom?: string;
  onOpen: () => void;
}) {
  const [outcome, setOutcome] = React.useState(() => sealOutcome(clausesForFramework(clausesFrom ?? framework.id)));
  // An unmapped package is ready by what its reports hold, for the scope its page opens on. Read
  // after mount, since the reports come from localStorage-backed stores.
  React.useEffect(() => {
    if (!framework.unmapped) return;
    const { from, to } = periodByValue('last-quarter');
    setOutcome(
      sealOutcome(
        clausesForFramework(framework.id).map((c) =>
          c.evidencedById && reportEvidence(c.evidencedById, from, to) === 'missing' ? { ...c, state: 'notAvailable' } : c,
        ),
      ),
    );
  }, [framework]);

  return (
    <NavCard
      title={framework.name}
      description={framework.description}
      onClick={onOpen}
      tagSlot={
        <>
          <ReportStateChip state={outcome} />
          <StatusChip intent="info" dot={false} label={framework.version} />
        </>
      }
    />
  );
}
