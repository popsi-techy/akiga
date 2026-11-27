'use client';

import * as React from 'react';
import { useRouter } from 'next/navigation';
import { NavCard, StatusChip } from '@ds/components';
import {
  COMPLIANCE_FRAMEWORKS,
  LAYOUT_VERSIONS,
  clausesForFramework,
  sealOutcome,
  type ComplianceFramework,
} from '@/data/reports';
import { ReportStateChip } from './ReportStateChip';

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
              {f.v2Href && (
                <LiveFramework
                  framework={{ ...f, name: `${f.name} V2 · ${LAYOUT_VERSIONS.v2?.name}`, description: LAYOUT_VERSIONS.v2?.description ?? f.description }}
                  clausesFrom={f.id}
                  onOpen={() => router.push(f.v2Href as string)}
                />
              )}
              {f.v3Href && (
                <LiveFramework
                  framework={{ ...f, name: `${f.name} V3` }}
                  clausesFrom={f.id}
                  onOpen={() => router.push(f.v3Href as string)}
                />
              )}
              {f.v4Href && (
                <LiveFramework
                  framework={{ ...f, name: `${f.name} V4` }}
                  clausesFrom={f.id}
                  onOpen={() => router.push(f.v4Href as string)}
                />
              )}
              {f.v5Href && (
                <LiveFramework
                  framework={{ ...f, name: `${f.name} V5` }}
                  clausesFrom={f.id}
                  onOpen={() => router.push(f.v5Href as string)}
                />
              )}
              {f.v6Href && (
                <LiveFramework
                  framework={{ ...f, name: `${f.name} V6 · ${LAYOUT_VERSIONS.v6?.name}`, description: LAYOUT_VERSIONS.v6?.description ?? f.description }}
                  clausesFrom={f.id}
                  onOpen={() => router.push(f.v6Href as string)}
                />
              )}
              {f.v7Href && (
                <LiveFramework
                  framework={{ ...f, name: `${f.name} V7 · ${LAYOUT_VERSIONS.v7?.name}`, description: LAYOUT_VERSIONS.v7?.description ?? f.description }}
                  clausesFrom={f.id}
                  onOpen={() => router.push(f.v7Href as string)}
                />
              )}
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
  const clauses = clausesForFramework(clausesFrom ?? framework.id);
  const outcome = sealOutcome(clauses);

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
