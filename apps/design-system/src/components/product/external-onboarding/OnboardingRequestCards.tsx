'use client';

import * as React from 'react';
import Description from '@mui/icons-material/Description';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import ListAlt from '@mui/icons-material/ListAlt';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import { IdentityCell } from '@ds/components';
import { getIdentityType, requestFields, type OnboardingRequest } from '@/data/external-onboarding';
import { formatRequestDateTime } from '@/data/access-requests';
import { answerText } from '@/components/product/onboarding-forms/FormFieldInput';
import { AttributePreviewCard } from '@/components/product/directory/AttributePreviewCard';
import { InfoRow } from '@/components/product/directory/DetailShell';
import { infoIcon } from '@/components/product/directory/infoIcons';
import { formatDate } from '@/lib/datetime';

/** What the requester asked for and answered, on the external person's page, so the sponsor decides from it. */
export function OnboardingRequestCards({ request }: { request: OnboardingRequest }) {
  const type = getIdentityType(request.typeId);
  const asked = request.decision?.askedFor ?? request;
  const answers = requestFields(request, type).filter((f) => request.details[f.id]);

  return (
    <>
      <AttributePreviewCard
        title="Onboarding Request"
        icon={<Description />}
        drawerIcon={<DescriptionOutlined sx={{ fontSize: 22 }} />}
        rows={[
          <InfoRow key="why" icon={infoIcon.subject} label="Justification" valueWrap value={request.justification} />,
          <InfoRow
            key="dates"
            icon={infoIcon.duration}
            label="Requested Access"
            valueWrap
            value={asked.endDate ? `${formatDate(asked.startDate)} to ${formatDate(asked.endDate)}` : `From ${formatDate(asked.startDate)}, no end date`}
          />,
          <InfoRow key="by" icon={infoIcon.person} label="Requested By" value={<IdentityCell name={request.requestedBy.name} compact />} />,
          <InfoRow key="on" icon={infoIcon.submitted} label="Submitted On" value={formatRequestDateTime(request.submittedAt)} />,
          <InfoRow key="id" icon={infoIcon.id} label="Request ID" value={request.reference} />,
        ]}
      />
      {answers.length > 0 && (
        <AttributePreviewCard
          title={`${type?.name ?? 'Form'} Details`}
          icon={<ListAlt />}
          drawerIcon={<ListAltOutlined sx={{ fontSize: 22 }} />}
          description="Everything the requester answered on the onboarding form."
          rows={answers.map((f) => (
            <InfoRow key={f.id} icon={infoIcon.item} label={f.label} valueWrap value={answerText(f, request.details[f.id])} />
          ))}
        />
      )}
    </>
  );
}
