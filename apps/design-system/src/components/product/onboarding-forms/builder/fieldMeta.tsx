'use client';

import * as React from 'react';
import AlternateEmail from '@mui/icons-material/AlternateEmail';
import ArrowDropDownCircleOutlined from '@mui/icons-material/ArrowDropDownCircleOutlined';
import CheckBoxOutlined from '@mui/icons-material/CheckBoxOutlined';
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined';
import DateRangeOutlined from '@mui/icons-material/DateRangeOutlined';
import EventOutlined from '@mui/icons-material/EventOutlined';
import Notes from '@mui/icons-material/Notes';
import Numbers from '@mui/icons-material/Numbers';
import PhoneOutlined from '@mui/icons-material/PhoneOutlined';
import RadioButtonCheckedOutlined from '@mui/icons-material/RadioButtonCheckedOutlined';
import ShortText from '@mui/icons-material/ShortText';
import TitleOutlined from '@mui/icons-material/TitleOutlined';
import UploadFileOutlined from '@mui/icons-material/UploadFileOutlined';
import { type FormFieldType } from '@/data/onboarding-forms';

const ICONS: Record<FormFieldType, React.ComponentType<{ sx?: object; className?: string }>> = {
  text: ShortText,
  'long-text': Notes,
  number: Numbers,
  email: AlternateEmail,
  phone: PhoneOutlined,
  dropdown: ArrowDropDownCircleOutlined,
  'multi-select': ChecklistOutlined,
  radio: RadioButtonCheckedOutlined,
  checkbox: CheckBoxOutlined,
  date: EventOutlined,
  'date-range': DateRangeOutlined,
  file: UploadFileOutlined,
  section: TitleOutlined,
};

export function FieldTypeIcon({ type, size = 18, className }: { type: FormFieldType; size?: number; className?: string }) {
  const Icon = ICONS[type];
  return <Icon sx={{ fontSize: size }} className={className} />;
}

/** What a drag carries. Kept in the builder too: browsers hide a drag's data until the drop. */
export type DragPayload = { kind: 'new'; type: FormFieldType } | { kind: 'move'; id: string };
export const DRAG_MIME = 'application/x-akiga-form-field';

/**
 * A small picture of what is being dragged, used as the drag image so the cursor carries the
 * field, not a screenshot of the card it came from. Removed right after the browser copies it.
 */
export function setFieldDragImage(e: React.DragEvent, label: string) {
  const ghost = document.createElement('div');
  ghost.className =
    'pointer-events-none fixed -left-[999px] top-0 flex items-center gap-2 rounded-lg bg-surface px-3 py-2 text-body-sm-strong text-text-primary ring-1 ring-border';
  // The dashboard's drag look: lifted, slightly tilted, almost opaque.
  Object.assign(ghost.style, { transform: 'rotate(2deg)', opacity: '0.92', boxShadow: 'var(--ds-elevation-lg)' });
  ghost.textContent = label;
  document.body.appendChild(ghost);
  e.dataTransfer.setDragImage(ghost, 16, 18);
  window.setTimeout(() => ghost.remove(), 0);
}
