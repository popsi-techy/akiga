import * as React from 'react';

/**
 * EntityTitle — the text of a heading that names records, read as a phrase: the names at the
 * heading's weight in the primary ink, the words that join them at regular weight in the
 * secondary ink. No slashes or dots; the weight change alone separates them.
 *
 *   Entitlement Graph of **System Administrator** in **Salesforce**
 *   **Finance Payments Policy** – Violated by **Alex Kim**   (the SoD resolution header)
 *
 * `parts` is the phrase in order: a string is joining text, `{ name }` is a record's name.
 * It takes its size from the heading around it (Modal, Drawer, page title), so it goes inside
 * that heading's `title`. Screen readers hear the phrase as written.
 *
 * Not for a heading that names no record ("Assign Entitlements"), and not a breadcrumb: nothing
 * in it is a link.
 */
export type EntityTitlePart = string | { name: React.ReactNode };

export interface EntityTitleProps {
  /** The phrase in order. Strings are joining words (regular, secondary); `{ name }` is a record (heading weight, primary). */
  parts: EntityTitlePart[];
  className?: string;
}

export function EntityTitle({ parts, className }: EntityTitleProps) {
  return (
    <span className={['min-w-0 break-words', className].filter(Boolean).join(' ')}>
      {parts.map((p, i) => (
        <React.Fragment key={i}>
          {i > 0 && ' '}
          {typeof p === 'string' ? (
            <span className="font-normal text-text-secondary">{p}</span>
          ) : (
            <span className="text-text-primary">{p.name}</span>
          )}
        </React.Fragment>
      ))}
    </span>
  );
}

export default EntityTitle;
