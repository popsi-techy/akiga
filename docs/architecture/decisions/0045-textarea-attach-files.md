# ADR-0045: AttachmentTextArea, a reason and its evidence in one field

- Status: Accepted.
- Date: 2026-12-08

## Context

The access request's justification panel asks for a reason and for evidence: a text box, then a
separate Attach Files area (`FileAttachmentField`). A requester writing "the approval email is
attached" has to leave the box to attach it, and the files end up in a different place from the
sentence that mentions them. Chat and ticketing tools have taught people to look for a paperclip in
the box itself, to drop a file onto the text they are writing, and to see the file right there.

A first attempt put a paperclip on `TextArea` that fed a `FileAttachmentField` below it. The files
still showed away from the text, and the form had two places to add files and one to see them.

## Decision

1. **`AttachmentTextArea`** joins the Design System. One outline holds a fixed-height text box
   (`rows`, default 4) and, under it, the attached files as a single row of cards that scrolls
   sideways, so the text box keeps its height however many files there are. A paperclip at the
   bottom right opens a file picker; files dropped on the field are taken too, and the outline
   turns dashed brand while one is held over it. A drag of selected text is left alone.
2. The cards are `FileAttachmentField`'s own (`FileRow`, outlined), and opening one uses the same
   in-page preview (`FileAttachmentPreview`, split out of the field for this). A file reads the
   same to the requester as to the reviewer: type mark, name, size; a progress bar while it is
   read, then Uploaded, or Failed with its reason and Try Again; a click to preview and a kebab
   for Preview and Download; a remove button while editing.
3. It checks files with the shared `fileAttachment` helpers: `kinds` (default PDF, Word, image),
   `maxBytes` (10 MB) and `maxFiles`. Anything turned away also goes to `onReject` (a toast). At
   the limit the paperclip turns off and says why.
4. `TextArea` is unchanged. Use `FileAttachmentField` when files are the point of the field (an
   import, a document set); never pair the two for the same files.
5. The access request justification is the first use, replacing its text box and Attach Files area.

## Consequences

- One field and one list for a reason and its evidence, drawn like the reviewer's list.
- A change to the file card or the preview changes both fields; that is the point.
- Sideways scrolling hides files past the right edge; the strip's scrollbar is the only cue, which
  is acceptable for a justification that rarely carries more than a few files.
