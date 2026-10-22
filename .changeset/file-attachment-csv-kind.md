---
"@akiga/design-system-app": minor
---

FileAttachmentField gains `kinds` (default PDF, Word, image) and a `csv` kind: `kinds={['csv']}` sets the accept list, the limits caption ("One CSV file (max 10MB)") and the wrong-type message together. A CSV downloads rather than previews; its tile uses the new `file.csv` token (categorical teal). One-file fields read "1 file max". The Reconciliation "Add Manually" drawer's CSV option now uses the field, the same drop zone as access-request attachments.

Fix: the empty drop zone's content now fills the zone (`flex-1`), so the icon, Browse and caption sit centred — before, `h-full` in a flex column left the spare height all below them.
