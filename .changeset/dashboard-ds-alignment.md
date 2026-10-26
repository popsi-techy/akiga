---
"@akiga/design-system-app": patch
---

Admin dashboard brought up to date with the Design System:
- Card headers use DS CardLink (ADR-0031): Show All (n) on list cards, the arrow on chart cards. The hand-built filter and arrow buttons are gone.
- Quick Actions use the DS IconTile.
- 20px gaps throughout.
- Deadline dates come from lib/datetime.
- High-risk user identities use RiskScoreChip, and SoD policies read "n Violations" instead of a fake risk label.
- The header is a noun-phrase title, "Governance Overview", with a description.
- Cards and KPI tiles lift with a light shadow on hover. StatTile links now use the shadow instead of a border and background change.
- Quick Actions tiles are blue, red, green and grey; the KPI tiles are all brand.
- The KPI tiles link to their lists.
- "Certifications Approaching Deadline" becomes "Upcoming Deadlines", and "High Risk Users" becomes "High-Risk User Identities".
