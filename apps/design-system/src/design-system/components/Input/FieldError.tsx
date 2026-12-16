import * as React from 'react';
import ErrorIcon from '@mui/icons-material/Error';

/**
 * The error line under a field: a filled error icon, then the message. One drawing for every
 * field (Input, TextArea, Select, Combobox, attachments), so an error is never told by colour
 * alone. Internal to the fields: set their `error` prop rather than using this directly.
 */
export function FieldError({ children }: { children: React.ReactNode }) {
  return (
    <span className="flex items-start gap-1">
      {/* 14px in the 16px caption line: 1px down centres it on the first line when text wraps. */}
      <ErrorIcon aria-hidden className="mt-px shrink-0" sx={{ fontSize: 14 }} />
      <span className="min-w-0">{children}</span>
    </span>
  );
}
