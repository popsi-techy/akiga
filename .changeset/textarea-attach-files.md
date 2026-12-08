---
"@akiga/design-system": minor
---

Adds `AttachmentTextArea` (ADR-0045): a reason and its evidence in one field. A fixed-height text
box with the attached files as FileAttachmentField cards in a sideways-scrolling strip under the text and a paperclip at the bottom right; files
dropped on the field are taken too. Checks kinds, size and count; rejects go to `onReject`.
