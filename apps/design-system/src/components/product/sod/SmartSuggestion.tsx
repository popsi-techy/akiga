"use client";

import * as React from "react";
import AutoAwesomeOutlined from "@mui/icons-material/AutoAwesomeOutlined";
import { AccessLead } from "./labels";
import type { AccessType } from "@/data/sod-types";

export interface SmartSuggestionItem {
  id: string;
  name: string;
  /** How many violations removing it clears, shown as ×n. */
  count: number;
  /** For the leading mark: the app's logo, or the role's own mark. */
  access: { appName: string; type: AccessType };
}

const TONE = {
  info: {
    box: "border-[var(--ds-color-status-info-border)] bg-[var(--ds-color-status-info-subtle)]",
    fg: "text-[var(--ds-color-status-info-fg)]",
  },
  danger: {
    box: "border-[var(--ds-color-status-danger-border)] bg-[var(--ds-color-status-danger-subtle)]",
    fg: "text-[var(--ds-color-status-danger-fg)]",
  },
} as const;

/**
 * The fewest removals that clear every SoD policy violation, in the info theme: a sparkle tile, a title with a
 * one-line count, one action on the right (Apply All, Undo, Remove All) and a chip per item that acts on
 * that item alone. Shared by the SoD resolution workspace and the access request's items step, so the
 * suggestion looks and behaves the same wherever it appears. With `tone="danger"`, an icon and no items it is
 * the matching notice above it (SoD Policy Violations), so the two read as one family.
 */
export function SmartSuggestion({
  title,
  subtitle,
  tone = "info",
  icon,
  items = [],
  onItem,
  picked,
  action,
  className = "",
}: {
  title: string;
  subtitle: string;
  /** Info for a suggestion, danger for the problem it answers. */
  tone?: keyof typeof TONE;
  /** Replaces the sparkle in the tile. */
  icon?: React.ReactNode;
  items?: SmartSuggestionItem[];
  onItem?: (id: string) => void;
  /** Items already taken up, drawn in the brand tone. */
  picked?: Set<string>;
  /** The one action on the right. */
  action?: { label: string; onClick: () => void; disabled?: boolean };
  className?: string;
}) {
  const t = TONE[tone];
  return (
    <div className={`rounded-xl border p-4 ${t.box} ${className}`}>
      <div className="flex items-start gap-3">
        <span
          className={`grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-surface [&>svg]:!text-[20px] ${t.fg}`}
        >
          {icon ?? <AutoAwesomeOutlined />}
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="text-body-strong text-text-primary">{title}</div>
              <p className="mt-0.5 text-caption leading-5 text-text-secondary">
                {subtitle}
              </p>
            </div>
            {action && (
              <button
                type="button"
                onClick={action.onClick}
                disabled={action.disabled}
                className={`shrink-0 rounded-md px-2 py-1 text-body-sm-strong ${t.fg} transition-colors hover:bg-surface disabled:cursor-default disabled:opacity-50`}
              >
                {action.label}
              </button>
            )}
          </div>
          {items.length > 0 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {items.map((item) => {
                const on = Boolean(picked?.has(item.id));
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => onItem?.(item.id)}
                    title={`Remove ${item.name}`}
                    className={[
                      "inline-flex items-center gap-1.5 rounded-pill border bg-surface py-1 pl-1 pr-2.5 text-caption transition-colors",
                      on
                        ? "border-brand text-brand-active"
                        : "border-border text-text-primary hover:border-[var(--ds-color-status-info-solid)]",
                    ].join(" ")}
                  >
                    <AccessLead access={item.access} size={18} />
                    <span className="font-emphasis">{item.name}</span>
                    <span
                      className={[
                        "tabular-nums",
                        on ? "text-brand-active/70" : "text-text-tertiary",
                      ].join(" ")}
                    >
                      ×{item.count}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
