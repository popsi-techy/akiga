'use client';

import * as React from 'react';
import InfoOutlined from '@mui/icons-material/InfoOutlined';
import { Drawer, IdentityCell, InfoRow, InfoRowGroup, SegmentedControl, StatusChip, type StatusIntent } from '@ds/components';
import { infoIcon } from '@/components/product/directory';
import { ApplicationCell } from '@/components/product/directory/appResources';
import type { AccessRequest } from '@/data/access-request-types';
import { formatDate, formatDateTime } from '@/lib/datetime';

const OUTCOME: Record<string, { label: string; intent: StatusIntent }> = {
  approved: { label: 'Approved', intent: 'success' },
  rejected: { label: 'Rejected', intent: 'danger' },
  failed: { label: 'Failed', intent: 'danger' },
  pending: { label: 'Pending', intent: 'warning' },
};

type Tab = 'basic' | 'items' | 'decision';

/**
 * What a report reader needs to know about the access request behind the approval steps, in
 * three sections: the request itself (who, when, why), what was asked for with each item's
 * outcome, and who decided it. Reports only, the companion of the access certification
 * report's Certification Details drawer.
 */
export function RequestDetailsDrawer({
  request: r,
  status,
  statusIntent,
  typeLabel,
  onClose,
}: {
  request: AccessRequest;
  status: string;
  statusIntent: StatusIntent;
  typeLabel: string;
  onClose: () => void;
}) {
  const [tab, setTab] = React.useState<Tab>('basic');
  // An item without its own outcome takes the request's: pending until decided.
  const fallback = r.decision?.action ?? 'pending';
  // A cart lists its items; an older single-item request names its one item.
  const items = r.items?.length
    ? r.items.map((i) => ({ id: i.entitlementId, name: i.entitlementName, appId: i.applicationId, appName: i.applicationName, outcome: i.outcome ?? fallback }))
    : [{ id: r.id, name: r.itemName, appId: r.appId, appName: r.appName, outcome: fallback }];
  const duration =
    r.accessDurationKind === 'temporary' && r.accessDurationUntil ? `Temporary, until ${formatDate(r.accessDurationUntil)}` : 'Permanent';

  return (
    <Drawer open onClose={onClose} width={560} icon={<InfoOutlined />} title="Request Details" subtitle={r.reference}>
      <div className="space-y-6">
        <SegmentedControl
          variant="compact"
          ariaLabel="Request details section"
          value={tab}
          onChange={setTab}
          options={[
            { value: 'basic', label: 'Basic Details' },
            { value: 'items', label: `Requested Items (${items.length})` },
            ...(r.decision ? [{ value: 'decision' as const, label: 'Decision' }] : []),
          ]}
        />

        {tab === 'basic' && (
          <>
            <div className="flex flex-wrap items-center gap-2">
              <StatusChip intent={statusIntent} label={status} />
              <StatusChip intent="neutral" dot={false} label={typeLabel} />
            </div>

            <section>
              <h3 className="mb-2 text-body-sm-strong text-text-primary">User Identities</h3>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-md border border-border-subtle p-3">
                  <p className="mb-2 text-caption text-text-secondary">Requested By</p>
                  <IdentityCell name={r.requestedByName} email={r.requestedByEmail} />
                </div>
                <div className="rounded-md border border-border-subtle p-3">
                  <p className="mb-2 text-caption text-text-secondary">Requested For</p>
                  <IdentityCell name={r.requestedForName} email={r.requestedForEmail} />
                </div>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-body-sm-strong text-text-primary">Schedule</h3>
              <div className="rounded-lg border border-border px-4">
                <InfoRowGroup>
                  <InfoRow icon={infoIcon.submitted} label="Raised" value={formatDateTime(r.submittedAt)} />
                  <InfoRow icon={infoIcon.completed} label="Due" value={formatDateTime(r.dueAt)} />
                  {r.expiresAt && <InfoRow icon={infoIcon.completed} label="Expires" value={formatDateTime(r.expiresAt)} />}
                  <InfoRow icon={infoIcon.duration} label="Access Duration" value={duration} />
                </InfoRowGroup>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-body-sm-strong text-text-primary">Business Justification</h3>
              {r.justificationReason && <p className="mb-1 text-body-sm-strong text-text-primary">{r.justificationReason}</p>}
              <p className="text-body-sm text-text-secondary">{r.businessJustification || 'No justification was given.'}</p>
            </section>
          </>
        )}

        {tab === 'items' && (
          // Each item with its own outcome: a request can approve one and reject another.
          <ul className="space-y-2">
            {items.map((i) => {
              const o = OUTCOME[i.outcome] ?? OUTCOME.pending;
              return (
                <li key={i.id} className="flex items-center justify-between gap-3 rounded-md border border-border-subtle px-3 py-2.5">
                  <span className="min-w-0">
                    <span className="block truncate text-body-sm-medium text-text-primary">{i.name}</span>
                    {i.appName && (
                      <span className="mt-1 block text-caption">
                        <ApplicationCell id={i.appId} name={i.appName} />
                      </span>
                    )}
                  </span>
                  <StatusChip intent={o.intent} label={o.label} />
                </li>
              );
            })}
          </ul>
        )}

        {tab === 'decision' && r.decision && (
          <div className="rounded-lg border border-border px-4">
            <InfoRowGroup>
              <InfoRow icon={infoIcon.reviewer} label="Decided By" value={r.decision.decidedBy} />
              <InfoRow icon={infoIcon.completed} label="Decided At" value={formatDateTime(r.decision.decidedAt)} />
              {r.decision.justification && <InfoRow icon={infoIcon.subject} label="Approver Justification" value={r.decision.justification} />}
            </InfoRowGroup>
          </div>
        )}
      </div>
    </Drawer>
  );
}
