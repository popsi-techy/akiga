'use client';

import WarningAmberRounded from '@mui/icons-material/WarningAmberRounded';
import * as React from 'react';
import { useRouter } from 'next/navigation';
import CheckCircleOutline from '@mui/icons-material/CheckCircleOutline';
import CancelOutlined from '@mui/icons-material/CancelOutlined';
import EventRepeatOutlined from '@mui/icons-material/EventRepeatOutlined';
import PauseCircleOutlined from '@mui/icons-material/PauseCircleOutlined';
import PlayCircleOutlined from '@mui/icons-material/PlayCircleOutlined';
import PersonSearchOutlined from '@mui/icons-material/PersonSearchOutlined';
import BlockOutlined from '@mui/icons-material/BlockOutlined';
import History from '@mui/icons-material/History';
import { Card, EmptyState, IdentityCell, StatusChip, type TabItem } from '@ds/components';
import Person from '@mui/icons-material/Person';
import PersonOutlined from '@mui/icons-material/PersonOutlined';
import Handshake from '@mui/icons-material/Handshake';
import HandshakeOutlined from '@mui/icons-material/HandshakeOutlined';
import Category from '@mui/icons-material/Category';
import CategoryOutlined from '@mui/icons-material/CategoryOutlined';
import HistoryOutlined from '@mui/icons-material/HistoryOutlined';
import { listCustomAttributes } from '@/data/custom-attributes';
import { getCustomValues } from '@/data/custom-attribute-values';
import { formatCustomValue } from './CustomAttributeFields';
import { AttributePreviewCard } from './AttributePreviewCard';
import { DetailShell, DetailNotFound, InfoRow } from './DetailShell';
import { IdentityAccountsTab, IdentityRolesTab } from './IdentityRelationTabs';
import { EntityAvatar } from './EntityAvatar';
import { infoIcon } from './infoIcons';
import { externalStatus } from './identityStatus';
import { ExternalTypeChip, externalTypeLabel } from './ExternalTypeChip';
import { ExternalIdentityActions } from './ExternalIdentityActions';
import {
  accessEndsInDays,
  accessExpired,
  applicationNameFor,
  getExternalIdentityDetail,
  getUser,
} from '@/data/directory';
import { getExternalOverlay, type LifecycleAction } from '@/data/external-lifecycle';
import { formatDate, formatDateTime } from '@/lib/datetime';

const EVENT_LABEL: Record<LifecycleAction, string> = {
  approved: 'Onboarding approved',
  rejected: 'Onboarding rejected',
  extended: 'Contract extended',
  suspended: 'Access suspended',
  resumed: 'Access resumed',
  ended: 'Contract ended',
  'sponsor-assigned': 'Sponsor assigned',
};

/**
 * One external identity — the sponsor/admin's page for onboarding, contract and
 * access, kept under its own route so the sidebar never flips to Internal Identities.
 *
 * The same component serves both personas; `role` gates the two admin-only moves.
 * One status, as on the list: `externalStatus`, so a passed end date reads Expired here too.
 */
export function ExternalIdentityDetail({
  id,
  role,
  backHref,
  backLabel,
}: {
  id: string;
  role: 'admin' | 'reviewer';
  backHref: string;
  backLabel: string;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState('overview');
  // The lifecycle overlay is localStorage-backed, so resolve after mount and
  // re-read when an action changes it.
  const [mounted, setMounted] = React.useState(false);
  const [, bump] = React.useReducer((n: number) => n + 1, 0);
  React.useEffect(() => setMounted(true), []);

  if (!mounted) return null;

  const detail = getExternalIdentityDetail(id);
  if (!detail) return <DetailNotFound title="External Identity Not Found" backHref={backHref} backLabel={backLabel} />;

  const { identity, accounts, technicalRoles, businessRoles } = detail;
  const status = externalStatus(identity);
  const overlay = getExternalOverlay(id);
  const events = overlay?.events ?? [];

  const sponsor = identity.sponsorId ? getUser(identity.sponsorId) : null;
  const customAttributes = listCustomAttributes();
  const customValues = getCustomValues('identity', identity.id);
  const expired = accessExpired(identity);
  const endsInDays = accessEndsInDays(identity);

  // Same tabs as an internal identity's page, counts in the labels.
  const tabs: TabItem[] = [
    { value: 'overview', label: 'Overview' },
    { value: 'accounts', label: 'App Accounts', count: accounts.length },
    { value: 'technical-roles', label: 'Technical Roles', count: technicalRoles.length },
    { value: 'business-roles', label: 'Business Roles', count: businessRoles.length },
  ];
  // Access is only added to someone who can sign in.
  const canAdd = identity.status === 'active' && !expired;

  const endNote = !identity.accessEndsOn
    ? undefined
    : expired
      ? `Ended ${formatDate(identity.accessEndsOn)} — access is still enabled.`
      : identity.status === 'active' && endsInDays !== null && endsInDays <= 30 && endsInDays >= 0
        ? `Ends in ${endsInDays} day${endsInDays === 1 ? '' : 's'}.`
        : undefined;

  return (
    <DetailShell
      avatar={<EntityAvatar kind="user" name={identity.name} size="md" />}
      title={identity.name}
      description={`${externalTypeLabel(identity.externalType)}${identity.organization ? ` · ${identity.organization}` : ''}`}
      chips={
        <>
          <ExternalTypeChip type={identity.externalType} />
          <StatusChip intent={status.intent} label={status.label} />
        </>
      }
      actions={<ExternalIdentityActions row={identity} role={role} variant="header" onChanged={bump} />}
      tabs={tabs}
      tab={tab}
      onTab={setTab}
    >
      {tab === 'overview' && (
        <div className="grid items-start gap-5 lg:grid-cols-2">
          <AttributePreviewCard
            title="Identity"
            icon={<Person />}
            drawerTitle="Identity Details"
            description="Who this person is, and where they came from. The overview shows the first five."
            drawerIcon={<PersonOutlined sx={{ fontSize: 22 }} />}
            rows={[
              <InfoRow key="email" icon={infoIcon.email} label="Email" value={identity.email} />,
              <InfoRow key="type" icon={infoIcon.type} label="Type" value={<ExternalTypeChip type={identity.externalType} />} />,
              <InfoRow key="organization" icon={infoIcon.department} label="Organization" value={identity.organization ?? '—'} />,
              <InfoRow
                key="source"
                icon={infoIcon.application}
                label="Source Application"
                value={identity.sourceApplicationId ? applicationNameFor(identity.sourceApplicationId) : '—'}
              />,
            ]}
          />

          <AttributePreviewCard
            title="Sponsorship & Contract"
            icon={<Handshake />}
            drawerTitle="Sponsorship and Contract"
            description="Who sponsors this person, and when the contract runs. The overview shows the first five."
            drawerIcon={<HandshakeOutlined sx={{ fontSize: 22 }} />}
            rows={[
              <InfoRow
                key="sponsor"
                icon={infoIcon.owner}
                label="Sponsor"
                // The person, as everywhere a person is shown: avatar, name, email under.
                value={
                  sponsor ? (
                    <IdentityCell name={sponsor.name} email={sponsor.email} />
                  ) : (
                    <StatusChip intent="warning" label="Unsponsored" />
                  )
                }
                valueWrap
              />,
              <InfoRow key="status" icon={infoIcon.status} label="Status" value={<StatusChip intent={status.intent} label={status.label} />} />,
              <InfoRow
                key="starts"
                icon={infoIcon.jobTitle}
                label="Contract Starts"
                value={identity.accessStartsOn ? formatDate(identity.accessStartsOn) : '—'}
              />,
              <InfoRow
                key="ends"
                icon={infoIcon.updated}
                label="Contract Ends"
                value={
                  // A plain date, as in the list's End Date column: urgency is the text color.
                  !identity.accessEndsOn ? (
                    <span className="text-text-tertiary">Not Set</span>
                  ) : expired ? (
                    <span className="text-[var(--ds-color-status-danger-fg)]">{formatDate(identity.accessEndsOn)}</span>
                  ) : endNote ? (
                    <span className="inline-flex items-center gap-1 text-[var(--ds-color-status-warning-fg)]">
                      <WarningAmberRounded sx={{ fontSize: 14 }} aria-hidden />
                      {formatDate(identity.accessEndsOn)} · {endNote.replace(/\.$/, '')}
                    </span>
                  ) : (
                    formatDate(identity.accessEndsOn)
                  )
                }
              />,
            ]}
          />

          {/* The tenant's own attributes, as on an internal identity. */}
          {customAttributes.length > 0 && (
            <AttributePreviewCard
              title="Custom Attributes"
              icon={<Category />}
              drawerTitle="Custom Attributes"
              description="Fields this tenant added. The overview shows the first five."
              drawerIcon={<CategoryOutlined sx={{ fontSize: 22 }} />}
              className="lg:col-span-2"
              rows={customAttributes.map((a) => (
                <InfoRow
                  key={a.id}
                  icon={infoIcon.type}
                  label={a.displayName}
                  value={formatCustomValue(a, customValues[a.id]) ?? <span className="text-text-tertiary">—</span>}
                />
              ))}
            />
          )}

          <Card title="Lifecycle History" icon={<History />} padding={events.length ? 'none' : undefined} className="lg:col-span-2">
            {events.length === 0 ? (
              <EmptyState
                icon={<HistoryOutlined />}
                title="No Lifecycle Changes"
                description="Approvals, extensions, suspensions and contract changes appear here."
              />
            ) : (
              <ol className="flex flex-col gap-0 px-5 py-4">
                {events.map((e, i) => (
                  <li key={i} className="flex items-start gap-3 py-2">
                    <span className="mt-0.5 shrink-0 text-icon">
                      <LifecycleGlyph action={e.action} />
                    </span>
                    <div className="min-w-0">
                      <p className="text-body-sm-strong text-text-primary">{EVENT_LABEL[e.action]}</p>
                      {e.note && <p className="text-caption text-text-secondary">{e.note}</p>}
                    </div>
                    <span className="ml-auto shrink-0 whitespace-nowrap text-caption text-text-tertiary">
                      {formatDateTime(e.at)}
                    </span>
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      )}

      {/* The same tabs as an internal identity: search, filter and Add, from one component. */}
      {tab === 'accounts' && (
        <IdentityAccountsTab
          identityId={identity.id}
          identityName={identity.name}
          accounts={accounts}
          canAdd={canAdd}
          onOpen={(r) => router.push(`/iga/directory/app-accounts/${r.id}`)}
          onChanged={bump}
          emptyMessage="This external identity holds no application accounts yet."
        />
      )}
      {tab === 'technical-roles' && (
        <IdentityRolesTab
          kind="technical"
          identityId={identity.id}
          identityName={identity.name}
          roles={technicalRoles}
          canAdd={canAdd}
          onOpen={(roleId) => router.push(`/iga/directory/technical-roles/${roleId}`)}
          onChanged={bump}
          emptyMessage="This external identity is assigned no technical roles yet."
        />
      )}
      {tab === 'business-roles' && (
        <IdentityRolesTab
          kind="business"
          identityId={identity.id}
          identityName={identity.name}
          roles={businessRoles}
          canAdd={canAdd}
          onOpen={(roleId) => router.push(`/iga/directory/business-roles/${roleId}`)}
          onChanged={bump}
          emptyMessage="This external identity is assigned no business roles yet."
        />
      )}
    </DetailShell>
  );
}

function LifecycleGlyph({ action }: { action: LifecycleAction }) {
  const sx = { fontSize: 18 } as const;
  switch (action) {
    case 'approved':
      return <CheckCircleOutline sx={sx} />;
    case 'rejected':
      return <CancelOutlined sx={sx} />;
    case 'extended':
      return <EventRepeatOutlined sx={sx} />;
    case 'suspended':
      return <PauseCircleOutlined sx={sx} />;
    case 'resumed':
      return <PlayCircleOutlined sx={sx} />;
    case 'ended':
      return <BlockOutlined sx={sx} />;
    case 'sponsor-assigned':
      return <PersonSearchOutlined sx={sx} />;
  }
}

export default ExternalIdentityDetail;
