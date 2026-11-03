---
"@akiga/design-system-app": patch
---

The base email footer's **contact support** line uses the link colour, not brand orange.

`For Assistance, contact support` is an invitation to follow a link. Brand orange made it look
like a label. The words now use `EmailTextLink` — the same `text-text-link` colour and underline
every other in-email link already uses — so the action reads as a link even when a mail client
drops colour.
