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

type Tab = 'basic' | 'items';

/**
 * What a report reader needs to know about the access request behind the approval steps, in
 * two sections: the request itself (who, when, why, and when it completed), and what was asked
 * for with each item's outcome, duration and approver justification. Reports only, the companion of the access certification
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
  // Access duration and the approver's justification belong to each item, not to the request.
  const durationOf = (kind: string, until?: string) =>
    kind === 'temporary' && until ? `Temporary, until ${formatDate(until)}` : 'Permanent';
  const items = r.items?.length
    ? r.items.map((i) => ({
        id: i.entitlementId,
        name: i.entitlementName,
        appId: i.applicationId,
        appName: i.applicationName,
        outcome: i.outcome ?? fallback,
        duration: durationOf(i.accessDurationKind, i.accessDurationUntil),
        note: i.decisionNote,
      }))
    : [
        {
          id: r.id,
          name: r.itemName,
          appId: r.appId,
          appName: r.appName,
          outcome: fallback,
          duration: durationOf(r.accessDurationKind, r.accessDurationUntil),
          note: r.decision?.justification,
        },
      ];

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
          ]}
        />

        {tab === 'basic' && (
          // Overview (what it is, and when it completed), Request (who asked, for whom, when, and why).
          <div className="space-y-4">
            <section>
              <h3 className="mb-2 text-body-sm-strong text-text-primary">Overview</h3>
              <div className="rounded-lg border border-border px-4">
                <InfoRowGroup>
                  <InfoRow icon={infoIcon.status} label="Status" value={<StatusChip intent={statusIntent} label={status} />} />
                  <InfoRow icon={infoIcon.type} label="Type" value={<StatusChip intent="neutral" dot={false} label={typeLabel} />} />
                  {r.decision && <InfoRow icon={infoIcon.completed} label="Completed" value={formatDateTime(r.decision.decidedAt)} />}
                </InfoRowGroup>
              </div>
            </section>

            <section>
              <h3 className="mb-2 text-body-sm-strong text-text-primary">Request</h3>
              <div className="rounded-lg border border-border px-4">
                <InfoRowGroup>
                  <InfoRow icon={infoIcon.person} label="Requested By" value={<IdentityCell compact name={r.requestedByName} />} />
                  <InfoRow icon={infoIcon.person} label="Requested For" value={<IdentityCell compact name={r.requestedForName} />} />
                  <InfoRow icon={infoIcon.submitted} label="Raised" value={formatDateTime(r.submittedAt)} />
                  <InfoRow icon={infoIcon.completed} label="Due" value={formatDateTime(r.dueAt)} />
                  {r.expiresAt && <InfoRow icon={infoIcon.completed} label="Expires" value={formatDateTime(r.expiresAt)} />}
                  {r.justificationReason && <InfoRow icon={infoIcon.type} label="Reason" value={r.justificationReason} />}
                  <InfoRow
                    icon={infoIcon.subject}
                    label="Business Justification"
                    valueWrap
                    value={r.businessJustification || 'No justification was given.'}
                  />
                </InfoRowGroup>
              </div>
            </section>
          </div>
        )}

        {tab === 'items' && (
          // Each item with its own outcome, access duration and approver justification: a request
          // can approve one item for a month and reject another.
          <ul className="space-y-3">
            {items.map((i) => {
              const o = OUTCOME[i.outcome] ?? OUTCOME.pending;
              return (
                <li key={i.id} className="rounded-lg border border-border">
                  <div className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
                    <span className="min-w-0">
                      <span className="block truncate text-body-sm-strong text-text-primary">{i.name}</span>
                      {i.appName && (
                        <span className="mt-1 block text-caption">
                          <ApplicationCell id={i.appId} name={i.appName} />
                        </span>
                      )}
                    </span>
                    <StatusChip intent={o.intent} label={o.label} />
                  </div>
                  <div className="px-4">
                    <InfoRowGroup>
                      <InfoRow icon={infoIcon.duration} label="Access Duration" value={i.duration} />
                      {i.note && <InfoRow icon={infoIcon.subject} label="Approver Justification" valueWrap value={i.note} />}
                    </InfoRowGroup>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </Drawer>
  );
}
