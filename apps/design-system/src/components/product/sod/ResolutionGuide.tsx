'use client';

import * as React from 'react';
import PlayCircle from '@mui/icons-material/PlayCircle';
import PlayArrowRounded from '@mui/icons-material/PlayArrowRounded';
import { DismissButton, Modal, Tooltip } from '@ds/components';

/**
 * The SoD resolution video guide: a compact media row above the violated combinations, and the
 * modal that plays it.
 *
 * It sits with the content, not beside the resolve button, so it never competes with the
 * page's one action and never reads as something done to this violation. A reviewer who
 * no longer needs it hides it; the choice is remembered in this browser, and the guide stays
 * reachable from the help icon beside the page title.
 */
export const RESOLUTION_GUIDE = {
  src: '/guides/sod-violation-resolution.mp4',
  poster: '/guides/sod-violation-resolution.jpg',
  title: 'How to Resolve a Violation',
};

/** Parked by the owner (2026-11-11): flip to true to show the guide row and help icon again. */
export const RESOLUTION_GUIDE_ENABLED = false;

const HIDDEN_KEY = 'iga.sodResolutionGuideHidden';

/** Whether the reviewer has hidden the guide card, kept in localStorage. */
export function useResolutionGuideHidden(): [boolean, (hidden: boolean) => void] {
  // Hidden until read, so a reviewer who hid it never sees the card flash in on load.
  const [hidden, setHidden] = React.useState(true);
  React.useEffect(() => {
    try {
      setHidden(window.localStorage.getItem(HIDDEN_KEY) === '1');
    } catch {
      setHidden(false);
    }
  }, []);
  const update = React.useCallback((next: boolean) => {
    setHidden(next);
    try {
      if (next) window.localStorage.setItem(HIDDEN_KEY, '1');
      else window.localStorage.removeItem(HIDDEN_KEY);
    } catch {
      /* storage unavailable: the choice lasts for this visit only */
    }
  }, []);
  return [hidden, update];
}

/**
 * A media row above the combinations: a mini poster, a title and a one-line description.
 * Only a hairline border on white, so it reads as an aid beside the content rather than a
 * notice about it.
 */
export function ResolutionGuideHint({ onPlay, onHide }: { onPlay: () => void; onHide: () => void }) {
  return (
    <div className="group mb-5 flex items-center gap-2 rounded-md border border-border bg-surface p-2 pr-3 transition-colors hover:border-border-strong">
      <button
        type="button"
        onClick={onPlay}
        aria-label={`Play ${RESOLUTION_GUIDE.title}`}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-sm text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-subtle"
      >
        <span className="relative block h-10 w-16 shrink-0 overflow-hidden rounded-sm border border-border bg-subtle">
          {/* eslint-disable-next-line @next/next/no-img-element -- a local poster frame */}
          <img src={RESOLUTION_GUIDE.poster} alt="" className="h-full w-full object-cover object-left-top" />
          <span className="absolute inset-0 grid place-items-center bg-[rgba(23,43,77,0.25)]">
            <span className="grid h-5 w-5 place-items-center rounded-full bg-surface text-brand shadow-sm">
              <PlayArrowRounded sx={{ fontSize: 15 }} />
            </span>
          </span>
        </span>
        <span className="block min-w-0">
          <span className="block truncate text-body-sm-strong text-text-primary group-hover:text-text-link">
            {RESOLUTION_GUIDE.title}
          </span>
          <span className="mt-0.5 block truncate text-caption text-text-secondary">
            Each step, from revoking access to submitting the resolution
          </span>
        </span>
      </button>
      <Tooltip title="Hide Guide">
        <span>
          <DismissButton ariaLabel="Hide Resolution Guide" onClick={onHide} />
        </span>
      </Tooltip>
    </div>
  );
}

export function ResolutionGuideModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      icon={<PlayCircle />}
      title={RESOLUTION_GUIDE.title}
      subtitle="Revoking access, accepting risk, and submitting the resolution, step by step."
      width={1000}
    >
      {/* Mounted only while open, so closing the modal also stops playback. */}
      {open && (
        <video
          src={RESOLUTION_GUIDE.src}
          poster={RESOLUTION_GUIDE.poster}
          controls
          autoPlay
          playsInline
          className="block aspect-[16/10] w-full rounded-lg border border-border bg-subtle"
        />
      )}
    </Modal>
  );
}
