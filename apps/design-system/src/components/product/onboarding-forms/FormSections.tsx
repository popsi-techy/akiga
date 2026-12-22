'use client';

import * as React from 'react';
import ContactPhoneOutlined from '@mui/icons-material/ContactPhoneOutlined';
import DescriptionOutlined from '@mui/icons-material/DescriptionOutlined';
import KeyOutlined from '@mui/icons-material/KeyOutlined';
import ListAltOutlined from '@mui/icons-material/ListAltOutlined';
import PlaceOutlined from '@mui/icons-material/PlaceOutlined';
import ReceiptLongOutlined from '@mui/icons-material/ReceiptLongOutlined';
import ShieldOutlined from '@mui/icons-material/ShieldOutlined';
import WorkOutline from '@mui/icons-material/WorkOutline';
import { FormSection, InfoTip } from '@ds/components';
import { isSection, type FormField, type SectionIcon } from '@/data/onboarding-forms';

/*
 * A form's own sections are drawn with the DS FormSection, the same as the request drawer's
 * Person, Access and Sponsor sections: an outlined 18px icon, an h5 title, and an optional hint
 * from an info icon. Fields before the first section go under "{Type} Details", the heading the
 * drawer has always used for them.
 */

export const SECTION_ICONS: Record<SectionIcon, { label: string; Icon: typeof ListAltOutlined }> = {
  details: { label: 'Details', Icon: ListAltOutlined },
  work: { label: 'Work', Icon: WorkOutline },
  location: { label: 'Location', Icon: PlaceOutlined },
  access: { label: 'Access', Icon: KeyOutlined },
  documents: { label: 'Documents', Icon: DescriptionOutlined },
  billing: { label: 'Billing', Icon: ReceiptLongOutlined },
  contact: { label: 'Contact', Icon: ContactPhoneOutlined },
  security: { label: 'Security', Icon: ShieldOutlined },
};

export function SectionIconGlyph({ icon, size = 18 }: { icon?: SectionIcon; size?: number }) {
  const { Icon } = SECTION_ICONS[icon ?? 'details'] ?? SECTION_ICONS.details;
  return <Icon sx={{ fontSize: size }} />;
}

/** "{Type} Details", for fields that come before any section. */
export const leadSectionTitle = (typeName?: string) => `${typeName?.trim() || 'Identity Type'} Details`;

export interface FieldGroup {
  key: string;
  title: string;
  icon?: SectionIcon;
  hint?: string;
  fields: FormField[];
}

/** Splits a form at its section headings. Empty sections still show, so a requester sees what the admin made. */
export function groupFields(fields: FormField[], typeName?: string): FieldGroup[] {
  const groups: FieldGroup[] = [];
  fields.forEach((f) => {
    if (isSection(f)) {
      groups.push({ key: f.id, title: f.label.trim() || 'Untitled Section', icon: f.icon, hint: f.helpText?.trim() || undefined, fields: [] });
    } else {
      if (!groups.length) groups.push({ key: 'lead', title: leadSectionTitle(typeName), fields: [] });
      groups[groups.length - 1].fields.push(f);
    }
  });
  return groups;
}

/** A form's own fields as the request drawer draws them: one DS FormSection per group. */
export function FormFieldSections({
  fields,
  typeName,
  renderField,
}: {
  fields: FormField[];
  typeName?: string;
  renderField: (f: FormField) => React.ReactNode;
}) {
  return (
    <>
      {groupFields(fields, typeName).map((g) => (
        <FormSection key={g.key} title={g.title} icon={<SectionIconGlyph icon={g.icon} />} hint={g.hint}>
          {g.fields.length ? <div className="grid grid-cols-2 gap-4">{g.fields.map(renderField)}</div> : null}
        </FormSection>
      ))}
    </>
  );
}

/** Only the heading of a section, for the builder canvas, where fields sit in one flat list. Matches FormSection's header. */
export function FormSectionHeading({ heading, icon, hint }: { heading: string; icon?: SectionIcon; hint?: string }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className="inline-flex h-[18px] w-[18px] shrink-0 text-icon [&_svg]:block">
        <SectionIconGlyph icon={icon} />
      </span>
      <h3 className="text-h5 text-text-primary">{heading.trim() || 'Untitled Section'}</h3>
      {hint ? <InfoTip content={hint} size={15} /> : null}
    </div>
  );
}

