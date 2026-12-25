"use client";

import * as React from "react";
import PolicyOutlined from "@mui/icons-material/PolicyOutlined";
import { AppIcon, Button, Modal, SettingsRow, Switch } from "@ds/components";
import { appTypeOf } from "@/components/product/directory/appResources";
import type { PolicyUseOption } from "./policyKind";

/** One use across the applications in hand: on, off, or (in bulk) left as each has it. */
type UseState = boolean | "mixed";

/**
 * What applications follow a policy for, one card with a switch per use. Each card names the policy that
 * applies instead, or the one they move from. In bulk, a use the applications differ on starts mixed and
 * is left alone unless changed. Turning every use off removes them from the policy.
 */
export function PolicyUsageDialog({
  open,
  onClose,
  adding,
  applicationIds,
  names,
  options,
  usesOf,
  currentOf,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  /** Adding new applications: every use starts on and one is needed. */
  adding: boolean;
  applicationIds: string[];
  /** The application's name, for the title of a single one. */
  names: (applicationId: string) => string;
  options: PolicyUseOption[];
  usesOf: (applicationId: string) => string[];
  /** The name of the policy an application follows now for a use. */
  currentOf: (applicationId: string, use: string) => string;
  /** The uses to change; a mixed one is left out. With every use off, `remove` removes. */
  onSave: (change: Record<string, boolean>, remove: boolean) => void;
}) {
  const able = React.useCallback(
    (o: PolicyUseOption) =>
      applicationIds.filter((id) => !o.unavailable?.when(id)),
    [applicationIds],
  );
  const start = React.useCallback((): Record<string, UseState> => {
    const state: Record<string, UseState> = {};
    options.forEach((o) => {
      const ids = able(o);
      if (adding) state[o.id] = ids.length > 0;
      else {
        const on = ids.filter((id) => usesOf(id).includes(o.id)).length;
        state[o.id] = on === 0 ? false : on === ids.length ? true : "mixed";
      }
    });
    return state;
  }, [adding, able, options, usesOf]);

  const [state, setState] = React.useState<Record<string, UseState>>(start);
  // Start over each time it opens, not on every render (the callers' functions are new each time).
  const wasOpen = React.useRef(open);
  React.useEffect(() => {
    if (open && !wasOpen.current) setState(start());
    wasOpen.current = open;
  }, [open, start]);

  const count = applicationIds.length;
  const one = count === 1 ? names(applicationIds[0]) : null;
  const allOff = options.every((o) => state[o.id] === false);
  const remove = !adding && allOff;

  const title = adding
    ? one
      ? `Add ${one}`
      : `Add ${count} Applications`
    : one
      ? `Edit Usage for ${one}`
      : `Edit Usage for ${count} Applications`;
  const confirmLabel = remove
    ? count === 1
      ? "Remove Application"
      : "Remove Applications"
    : adding
      ? count === 1
        ? "Add Application"
        : "Add Applications"
      : "Save";

  /** What the switch means for these applications: where they stay, move from or go back to. */
  const effect = (o: PolicyUseOption, ids: string[], v: UseState): string | null => {
    const here = ids.filter((id) => usesOf(id).includes(o.id));
    const elsewhere = ids.filter((id) => !here.includes(id));
    if (v === "mixed") return `On for ${here.length} of ${ids.length}. Each stays as it is unless you change this.`;
    // A policy they share by name; otherwise not every name fits on one line.
    const names = [...new Set(elsewhere.map((id) => currentOf(id, o.id)))];
    const from = names.length === 1 ? names[0] : "their current policies";
    const some = count > 1 && here.length > 0 && elsewhere.length > 0 ? `${elsewhere.length} of ${ids.length} ` : "";
    if (v) {
      const moving = names.some((n) => n !== "Default Policy");
      return moving ? `${some}${some ? "move" : count === 1 ? "Moves" : "Move"} here from ${from}.` : null;
    }
    if (here.length > 0) return `${count === 1 ? "Goes" : "Go"} back to the Default Policy.`;
    return `${count === 1 ? "Stays" : "Stay"} on ${names.length === 1 ? (from === "Default Policy" ? "the Default Policy" : from) : "their current policies"}.`;
  };

  const save = () => {
    const change: Record<string, boolean> = {};
    options.forEach((o) => {
      const v = state[o.id];
      if (v !== "mixed") change[o.id] = v;
    });
    onSave(change, remove);
    onClose();
  };

  return (
    // A short form, so the Modal shell (header with mark, title, subtitle and ✕; footer actions), not a
    // confirm Dialog. One application leads with its logo; several with the policy mark.
    <Modal
      open={open}
      onClose={onClose}
      title={title}
      subtitle={`Choose what ${count === 1 ? "this application follows" : "these applications follow"} the policy for.`}
      {...(one
        ? {
            leading: (
              <AppIcon
                app={one}
                logoFrom={appTypeOf(applicationIds[0])}
                size={32}
              />
            ),
          }
        : { icon: <PolicyOutlined /> })}
      width={520}
      scrollBody={false}
      footer={
        <>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant={remove ? "danger" : "primary"} onClick={save}>
            {confirmLabel}
          </Button>
        </>
      }
    >
      {/* One question, so a fieldset (without the browser's own margin and padding); a card per use. */}
      <fieldset className="m-0 flex min-w-0 flex-col gap-3 border-0 p-0">
        <legend className="sr-only">What this policy applies to</legend>
        {options.map((o) => {
          const ids = able(o);
          const skipped = count - ids.length;
          const v = state[o.id];
          const reason = o.unavailable?.reason;
          const note =
            ids.length === 0
              ? reason
              : [effect(o, ids, v), skipped > 0 ? `${skipped} ${skipped === 1 ? "has" : "have"} ${o.unavailable?.lacks}.` : null]
                  .filter(Boolean)
                  .join(" ") || undefined;
          return (
            <SettingsRow key={o.id} surface="subtle" title={o.label} description={o.description} note={note}>
              <Switch
                checked={v === true}
                // Adding needs one use, so the last one that is on stays on.
                disabled={
                  ids.length === 0 || (adding && v === true && options.filter((x) => state[x.id] === true).length === 1)
                }
                onChange={(_, on) => setState((s) => ({ ...s, [o.id]: on }))}
                inputProps={{ "aria-label": o.label }}
              />
            </SettingsRow>
          );
        })}
      </fieldset>
      {remove ? (
        <p className="text-body-sm text-text-secondary">
          With both off, {count === 1 ? "it is" : "they are"} removed from this policy.
        </p>
      ) : null}
    </Modal>
  );
}
