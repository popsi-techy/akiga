---
"@akiga/design-system-app": minor
---

Add Out-of-Band Detection Policies at `/iga/out-of-band-policies`: one set of review rules for changes made outside
IGA, followed by one or more applications (PDR-0005). An application names its policy on its
Policies tab, and Review Inbound Changes links to it. The list, detail and application picker are shared with Fulfillment
Policies through a `PolicyKind`. One Reviewers setting covers every kind of change.
