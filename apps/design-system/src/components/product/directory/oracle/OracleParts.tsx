'use client';

import * as React from 'react';
import VisibilityOutlined from '@mui/icons-material/VisibilityOutlined';
import VisibilityOffOutlined from '@mui/icons-material/VisibilityOffOutlined';
import { Input, StatusChip } from '@ds/components';
import { formatDateTime } from '@/lib/datetime';
import type { OracleTestResult } from '@/data/oracle-hcm';

/** A write-only secret: a stored one is never loaded back; typing replaces it. */
export function SecretInput({
  label,
  stored,
  value,
  onChange,
  hint,
  required,
}: {
  label: string;
  stored: boolean;
  value: string;
  onChange: (v: string) => void;
  hint?: React.ReactNode;
  required?: boolean;
}) {
  const [show, setShow] = React.useState(false);
  return (
    <Input
      label={label}
      required={required && !stored}
      hint={hint}
      type={show ? 'text' : 'password'}
      placeholder={stored ? 'Stored. Type a new one to replace it.' : `Enter the ${label.toLowerCase()}`}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      endAdornment={
        <button
          type="button"
          onClick={() => setShow((v) => !v)}
          aria-label={show ? `Hide ${label}` : `Show ${label}`}
          className="rounded-md p-0.5 text-icon hover:bg-surface-hover"
        >
          {show ? <VisibilityOffOutlined sx={{ fontSize: 18 }} /> : <VisibilityOutlined sx={{ fontSize: 18 }} />}
        </button>
      }
    />
  );
}

/** "Last Result  Successful  Dec 22, 2026 · 2:16 PM", and what the test found. */
export function TestResult({ result }: { result?: OracleTestResult }) {
  if (!result) return <p className="text-body-sm text-text-secondary">Not tested yet.</p>;
  return (
    <div className="flex flex-col gap-1">
      <div className="flex flex-wrap items-center gap-2 text-body-sm">
        <span className="text-text-tertiary">Last Result</span>
        <StatusChip intent={result.ok ? 'success' : 'danger'} label={result.ok ? 'Successful' : 'Failed'} />
        <span className="text-text-secondary">{formatDateTime(result.at)}</span>
      </div>
      <p className="text-caption text-text-secondary">{result.message}</p>
    </div>
  );
}

/** Numbered steps for work done in Oracle, not in IGA. */
export function Steps({ items }: { items: React.ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-2">
      {items.map((item, i) => (
        <li key={i} className="flex gap-2.5 text-body-sm text-text-secondary">
          <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-subtle text-caption-medium text-text-primary">
            {i + 1}
          </span>
          <span className="min-w-0 pt-px">{item}</span>
        </li>
      ))}
    </ol>
  );
}

/** Save the file the browser downloads. */
export function download(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/x-pem-file' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  URL.revokeObjectURL(url);
}
