'use client';

import * as React from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { Tabs } from '@ds/components';
import { COMPLIANCE_FRAMEWORKS, OPERATIONAL_REPORTS, REPORT_SCHEDULES } from '@/data/reports';
import { listReportsV2 } from '@/data/governance-analytics-v2';
import { useSetBreadcrumbs } from '@/lib/breadcrumb';
import { OperationalReportsTab } from './OperationalReportsTab';
import { CompliancePackagesTab } from './CompliancePackagesTab';
import { CustomAnalyticsTab } from './CustomAnalyticsTab';
import { SchedulesBody } from './SchedulesScreen';

type HubSection = 'operational' | 'compliance' | 'custom' | 'schedules';

const SECTIONS: HubSection[] = ['operational', 'compliance', 'custom', 'schedules'];
const isSection = (v: string | null): v is HubSection => SECTIONS.includes(v as HubSection);

/**
 * Reports — one page, four tabs: the standing registers, the compliance evidence
 * packages, custom reports, and the schedules that seal packages on a cadence.
 *
 * The active tab is mirrored to `?tab=` so a tab is linkable and survives a reload;
 * Registers is the default and drops the param.
 */
export function ReportsHubMainScreen() {
  const router = useRouter();
  const params = useSearchParams();
  const fromUrl = params.get('tab');

  const [custom, setCustom] = React.useState<ReturnType<typeof listReportsV2> | null>(null);
  React.useEffect(() => setCustom(listReportsV2()), []);

  useSetBreadcrumbs(null);

  const section: HubSection = isSection(fromUrl) ? fromUrl : 'operational';

  const setSection = (next: HubSection) => {
    const q = new URLSearchParams(Array.from(params.entries()));
    if (next === 'operational') q.delete('tab');
    else q.set('tab', next);
    const qs = q.toString();
    router.replace(qs ? `/iga/reports?${qs}` : '/iga/reports', { scroll: false });
  };

  return (
    <div className="flex h-full flex-col">
      <div className="mb-5 shrink-0">
        <h1 className="text-h2 text-text-primary">Reports</h1>
        <p className="mt-1 max-w-2xl text-body text-text-secondary">
          Operational reports and compliance evidence, from one catalog.
        </p>
      </div>

      <div className="mb-4 shrink-0">
        <Tabs
          aria-label="Reports Sections"
          value={section}
          onChange={(v) => setSection(v as HubSection)}
          items={[
            { value: 'operational', label: 'Reports', count: OPERATIONAL_REPORTS.filter((r) => !r.hidden).length },
            { value: 'custom', label: 'Custom', count: custom?.length },
            { value: 'compliance', label: 'Compliance Packages', count: COMPLIANCE_FRAMEWORKS.length },
            { value: 'schedules', label: 'Schedules', count: REPORT_SCHEDULES.length },
          ]}
        />
      </div>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col">
        {section === 'operational' && <OperationalReportsTab />}
        {section === 'compliance' && <CompliancePackagesTab />}
        {section === 'custom' && <CustomAnalyticsTab reports={custom} />}
        {section === 'schedules' && <SchedulesBody customReports={custom} />}
      </div>
    </div>
  );
}
