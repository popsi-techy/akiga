---
"design-system": minor
---

User identity **Risk Analysis** tab reworked: a four-tile strip (Risk Score with its SoD / Peers /
Access breakdown, Active SoD Violations, Peer Outliers, Last Evaluated with Recalculate), an
active-violations list with severity, status and expiry, and a master-detail Peer Analysis (pick a
peer group, then see the person's access against it with Outliers Only / All Access, adoption bar,
cross-group note and status). Peer groups under `PEER_MIN_COHORT` (5) members are flagged
"Small Group" and left out of the outlier count and risk score. `RiskScoreChip` gains `showScore`
to show the tier name alone.
