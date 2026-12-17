'use client';

import * as React from 'react';
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined';
import ChevronRight from '@mui/icons-material/ChevronRight';
import { Button, Drawer, InfoBanner, Section } from '@ds/components';
import { summaryOf, type Decisions, type ReviewTypeId, type UserAccess } from '@/data/user-access-items';
import { ConnectedRow, TYPE_ICON, countOf, pathLabel, typeLabel } from './accessReviewParts';

const where = (r: { type: ReviewTypeId; applicationName?: string }) => [typeLabel(r.type), r.applicationName].filter(Boolean).join(' · ');

/**
 * What the person ends up with once the review is locked. Decisions are made one grant at a time;
 * this adds them up, so a rejection that another role quietly undoes is seen before it is final.
 */
export function AccessSummaryDrawer({
  access,
  decisions,
  name,
  nextName,
  onClose,
  onOpen,
  onNext,
}: {
  access: UserAccess;
  decisions: Decisions;
  name: string;
  nextName?: string;
  onClose: () => void;
  onOpen: (id: string) => void;
  onNext: () => void;
}) {
  const s = summaryOf(access, decisions);
  return (
    <Drawer
      open
      onClose={onClose}
      width={640}
      icon={<ChecklistOutlined />}
      title="View Review Outcome"
      subtitle={`See what ${name} keeps and loses once the certification is locked.`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
          {s.pending.length === 0 && (
            <Button endIcon={<ChevronRight />} onClick={onNext}>
              {nextName ? `Next: ${nextName}` : 'Back to User Identities'}
            </Button>
          )}
        </>
      }
    >
      {s.pending.length === 0 && (
        <InfoBanner tone="success" description={`All of ${name}'s access is reviewed. ${s.removed.length ? `${countOf(s.kept + s.stays.length, 'item stays', 'items stay')} and ${countOf(s.removed.length, 'is', 'are')} removed.` : 'Everything stays.'}`} />
      )}
      {s.stays.length > 0 && (
        <Section title={`Rejected, but Access Stays (${s.stays.length})`} boxed description="Something else still grants this access. Reject that too if the access should go.">
          <ul>
            {s.stays.map((r) => {
              const role = access.items.find((i) => i.roleId && i.roleId === r.through.sourceId);
              return (
                <ConnectedRow
                  key={r.id}
                  icon={TYPE_ICON[r.type]}
                  name={<span className="truncate">{r.name}</span>}
                  caption={where(r)}
                  trailing={`Through ${pathLabel(r.through)}`}
                  onOpen={role ? () => onOpen(role.id) : undefined}
                />
              );
            })}
          </ul>
        </Section>
      )}
      {s.removed.length > 0 && (
        <Section title={`Will Be Removed (${s.removed.length})`} boxed>
          <ul>
            {s.removed.map((r) => (
              <ConnectedRow key={r.id} icon={TYPE_ICON[r.type]} name={<span className="truncate">{r.name}</span>} caption={where(r)} />
            ))}
          </ul>
        </Section>
      )}
      {s.pending.length > 0 && (
        <Section title={`Not Reviewed Yet (${s.pending.length})`} boxed>
          <ul>
            {s.pending.map((i) => (
              <ConnectedRow key={i.id} icon={TYPE_ICON[i.type]} name={<span className="truncate">{i.name}</span>} caption={where(i)} onOpen={() => onOpen(i.id)} />
            ))}
          </ul>
        </Section>
      )}
    </Drawer>
  );
}
