'use client';

import * as React from 'react';
import NotificationsOutlined from '@mui/icons-material/NotificationsOutlined';
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined';
import { Avatar, Button, FileAttachmentField } from '@ds/components';
import { formatDateTime } from '@/lib/datetime';
import type { ApprovalDecision } from '@/data/request-governance';
import { ToneChip, approverState } from './flowVocabulary';
import { PersonTip } from '../PersonTip';

/**
 * One person's answer, in its own card.
 *
 * A level decided by a group is a set of separate answers, and a flat list of rows made
 * them run together — three names, one of them with a paragraph attached, reading as one
 * block of text. Each answer gets a container so the eye can count them, and so a
 * justification belongs visibly to the person who wrote it.
 *
 * Shared by the canvas and the docked panel. The panel used to draw its own divided rows,
 * which is how the same decision came to look like two different objects a click apart —
 * and how "No longer required" on the canvas became "Waiting on this decision" in the
 * panel. One card, one vocabulary, two surfaces.
 */
export function ApproverCard({
  decision,
  label,
  showEmail = false,
  onNotify,
}: {
  decision: ApprovalDecision;
  /** The level's name, used when the person carries no title of their own. */
  label: string;
  /** The address as well as the name — the docked panel's close read. */
  showEmail?: boolean;
  /** Offered while this approver still owes an answer: sends them a reminder. */
  onNotify?: () => void;
}) {
  const state = approverState(decision);
  const files = decision.attachments ?? [];
  const owes = decision.state === 'current';

  // A card per person. The header row is the avatar centred against the name-and-title
  // block, with the answer opposite, so the three line up on one axis. What they wrote and
  // attached sits under the text column (avatar 32 + gap 12 = 44px in).
  return (
    <div className="rounded-lg border border-border bg-surface p-3">
      <div className="flex min-w-0 items-center gap-3">
        <Avatar name={decision.approver.name} size="sm" kind="person" />
        <div className="min-w-0 flex-1">
          <p className="flex min-w-0 items-center gap-1">
            <span className="truncate text-body-sm-strong text-text-primary">{decision.approver.name}</span>
            <PersonTip person={decision.approver} />
          </p>
          <p className="truncate text-caption text-text-secondary">{decision.approver.title ?? label}</p>
          {showEmail && <p className="truncate text-caption text-text-tertiary">{decision.approver.email}</p>}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          {owes && onNotify && (
            <Button
              variant="secondary"
              size="xs"
              startIcon={<NotificationsOutlined sx={{ fontSize: 16 }} />}
              onClick={onNotify}
              aria-label={`Notify ${decision.approver.name}`}
            >
              Notify
            </Button>
          )}
          {/* When they answered sits with the answer itself. */}
          {decision.decidedAt && (
            <span className="inline-flex items-center gap-1 whitespace-nowrap text-caption tabular-nums text-text-tertiary">
              <ScheduleOutlined aria-hidden sx={{ fontSize: 14 }} />
              {formatDateTime(decision.decidedAt)}
            </span>
          )}
          <ToneChip tone={state.tone} label={state.label} />
        </div>
      </div>

      {(decision.note || files.length > 0) && (
        <div className="mt-3 flex flex-col gap-3 pl-11">
          {decision.note && (
            <div className="rounded-md bg-subtle px-3 py-2">
              <p className="text-caption text-text-tertiary">Justification</p>
              <p className="mt-0.5 text-body-sm text-text-primary">{decision.note}</p>
            </div>
          )}
          {files.length > 0 && (
            <div>
              {/* A caption like "Justification", not the field's strong form label. */}
              <p className="mb-1.5 text-caption text-text-tertiary">
                {files.length === 1 ? '1 file attached to this decision' : `${files.length} files attached to this decision`}
              </p>
              <FileAttachmentField readOnly itemVariant="outlined" files={files} label="" />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
