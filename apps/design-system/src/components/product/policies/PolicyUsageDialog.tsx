"use client";

import * as React from "react";
import PolicyOutlined from "@mui/icons-material/PolicyOutlined";
import { AppIcon, Button, Checkbox, Modal } from "@ds/components";
import { appTypeOf } from "@/components/product/directory/appResources";
import type { PolicyUseOption } from "./policyKind";

/** One use across the applications in hand: on, off, or (in bulk) left as each has it. */
type UseState = boolean | "mixed";

/**
 * What applications follow a policy for, one checkbox per use. In bulk, a use the applications differ
 * on starts mixed and is left alone unless changed. Unchecking every use removes them from the policy.
 */
export function PolicyUsageDialog({
  open,
  onClose,
  adding,
  applicationIds,
  names,
  options,
  usesOf,
  onSave,
}: {
  open: boolean;
  onClose: () => void;
  /** Adding new applications: every use starts checked and one is needed. */
  adding: boolean;
  applicationIds: string[];
  /** The application's name, for the title of a single one. */
  names: (applicationId: string) => string;
  options: PolicyUseOption[];
  usesOf: (applicationId: string) => string[];
  /** The uses to change; a mixed one is left out. An empty set of checked uses with `remove` removes. */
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
  const noneChecked = options.every((o) => state[o.id] === false);
  const remove = !adding && noneChecked;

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
      subtitle={`${count === 1 ? "Choose what this application follows the policy for." : "Choose what these applications follow the policy for."} Anything unchecked follows the Default Policy.`}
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
      {/* One group of checkboxes, so a fieldset: the uses are one question. */}
      <fieldset className="flex flex-col gap-3">
        <legend className="sr-only">What this policy applies to</legend>
        {options.map((o) => {
          const ids = able(o);
          const skipped = count - ids.length;
          const v = state[o.id];
          const note =
            ids.length === 0
              ? o.unavailable?.reason
              : skipped > 0
                ? `${o.unavailable?.reason} ${skipped === 1 ? "1 application is" : `${skipped} applications are`} left as is.`
                : v === "mixed"
                  ? "Differs across these applications; left as each has it unless changed."
                  : null;
          return (
            <Checkbox
              key={o.id}
              checked={v === true}
              indeterminate={v === "mixed"}
              // Adding needs one use, so the last checked one stays.
              disabled={
                ids.length === 0 ||
                (adding &&
                  v === true &&
                  options.filter((x) => state[x.id] === true).length === 1)
              }
              onChange={(checked) =>
                setState((s) => ({ ...s, [o.id]: checked }))
              }
              label={
                <span className="flex flex-col">
                  <span className="text-body-sm-strong text-text-primary">
                    {o.label}
                  </span>
                  <span className="text-caption text-text-secondary">
                    {o.description}
                  </span>
                  {note ? (
                    <span className="text-caption text-text-tertiary">
                      {note}
                    </span>
                  ) : null}
                </span>
              }
            />
          );
        })}
      </fieldset>
      {remove ? (
        <p className="text-body-sm text-text-secondary">
          With nothing checked,{" "}
          {count === 1
            ? "it is removed from this policy"
            : "they are removed from this policy"}{" "}
          and follow the Default Policy for both.
        </p>
      ) : null}
    </Modal>
  );
}
