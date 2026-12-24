---
"@akiga/design-system-app": minor
---

The identity risk score starts from the worst problem, then adds points from four categories: access posture,
activity and drift, review hygiene, and lifecycle context (PDR-0018). Out-of-band access, overdue reviews and a
missing manager now count. The Risk Score card names the top reasons, how the person ranks and, under Reduce Score, which
actions lower it and to what. The full lists in the High-Risk Access and Unused Accounts drawers can be searched.
Each further severe problem starts the score 10 higher, up to 70. How It Is Calculated shows the score line by line,
worked examples, and every rule with an example. The score is worked out again whenever the person returns to the page (`useReturnToPage`).
