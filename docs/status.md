# Feature Status

What exists, what is hidden and what is open, so nobody rebuilds or forgets it. Research for each feature is a tab in the
[AK IGA doc](https://docs.google.com/document/d/1YaOZ2_w2j1KRx67ynDN_9FZKab5YuWtZa1hBqdr7F78/edit); the tab has the
feature's name, and a part such as Risk Score is inside its main feature's tab. An approved tab also has a one-page brief here, for AI models that cannot open the doc. So far: SoD.

Pages are under `/iga`. `npm run check:docs` fails if a page or file named here does not exist.

**Built** works in the prototype. **Hidden** is built and switched off. **Early** is partly built.

## Features

| Feature | State | Main pages | Research and handoffs in this repository |
|---|---|---|---|
| Dashboards | Built | `/dashboard`, `/reviewer/dashboard`, `/enduser/dashboard` | |
| Application Onboarding | Built | `/directory/applications/onboard`, `/directory/applications/[id]` | |
| Identities | Built | `/identities`, `/directory/user-identities`, `/directory/external-identities` | |
| Identities: Risk Score | Built | `/directory/user-identities/[id]` | [competitors](research/competitor-identity-risk-scores.md), [plan](research/identity-risk-score-plan.md) |
| Identities: Ownership Handover | Built | `/directory/user-identities/[id]` | |
| Access Requests | Built | `/enduser/access-requests`, `/reviewer/review-requests`, `/request-governance` | [request-governance](handoffs/request-governance-handoff.md), [flow canvas](handoffs/request-governance-flow-canvas-handoff.md), [item rail](handoffs/request-governance-item-rail-handoff.md), [extend access](handoffs/extend-access-drawer-handoff.md), [review request](handoffs/review-request-extension-and-new-account-handoff.md), [add entitlements](handoffs/add-entitlements-drawer-handoff.md) |
| Workflows and Approval Policies | Built | `/automation/workflows`, `/automation/approval-policies` | [workflow versions](handoffs/workflow-versions-handoff.md) |
| Provisioning Tasks | Built | `/provisioning-tasks`, `/provisioning-policies` | [persona audit](research/fulfillment-and-out-of-band-persona-audit-2026-12.md), [failed banner](handoffs/provisioning-failed-banner-handoff.md) |
| Out-of-Band Changes | Built | `/out-of-band-changes`, `/reviewer/work-items`; what is detected, in an application's Manage Connections (not confirmed, PDR-0022) | [out-of-band-detection.md](research/out-of-band-detection.md), [audit](research/inbound-changes-audit-2026-12.md), [handoff](handoffs/out-of-band-detection-handoff.md) |
| Emergency Access | Early | `/emergency` | [handoff](handoffs/emergency-access-v1-dev-handoff.md), [styling](handoffs/emergency-access-advanced-configuration-styling-handoff.md) |
| SoD | Built | `/sod-policies`, `/reviewer/sod-resolution-v3`, `/sod-policy-violations` | [brief](research/sod.md) |
| Nested Entitlements | Early | `/directory/entitlements/[id]` | [competitors](research/competitor-nested-entitlements-and-out-of-band.md), [effective access](handoffs/effective-access-review-handoff.md) |
| Access Certification | Built | `/certifications`, `/reviewer/access-certification` | [effective access](handoffs/effective-access-review-handoff.md) |
| Reports and Compliance | Built | `/reports`, `/reports/compliance/[id]` | [reports](handoffs/reports-handoff.md), [SAMA](handoffs/sama-report-handoff.md), [ISO 27001 package status](handoffs/iso-report-package-status-handoff.md) |
| Roles and Role Mining | Built | `/roles`, `/role-mining` | |
| License Governance | Built | `/license-governance` | |
| Peer Groups | Built | `/peer-groups` | |
| External Onboarding | Built | `/configurations/identity-types`, `/enduser/external-onboarding`, `/reviewer/sponsored-users` | |
| System Settings | Built | `/configurations` | [handoff](handoffs/system-settings-frontend-handoff.md), [branding](handoffs/branding-styling-handoff.md) |
| Top Bar and Navigation | Built | `/policies` | [top bar](handoffs/top-bar-dev-handoff.md) |

## Hidden on Purpose

Nothing is deleted. Turn one back on only when the owner asks. Do not build anything that depends on it.

| What | Switch | Where |
|---|---|---|
| Non-human identities | `NHI_ENABLED` | `apps/design-system/src/data/non-human-identities.ts` |
| Correlation on an application | `APP_CORRELATION_ENABLED` | `apps/design-system/src/data/application-setup.ts` |
| Video guide on an SoD violation | `RESOLUTION_GUIDE_ENABLED` | `apps/design-system/src/components/product/sod/ResolutionGuide.tsx` |
| Releasing a claimed out-of-band change | `RELEASE_CLAIM_ENABLED` | `apps/design-system/src/components/product/out-of-band/OobChangesQueue.tsx` |

## Waiting

- **Peer outliers on the Identities page.** Agreed, not built. Ask first: what counts as an outlier, where Show All goes,
  and whether groups under five people are left out.
- **Nested entitlements, Phase 0 and 1 ticket.** Not built: the assign and revoke warnings (one access needs or is paired
  with another), a preview of who gains or loses, and holders split into direct, inherited and both. Start with these.
- **Risk score, next steps.** Test the points on real customer data, then let customers change them. External identities
  have no score yet.
- **Emergency Access.** Employees cannot request it yet, and nothing reviews it afterwards. Its risk levels start at 40, 70
  and 90, while the rest of the product uses 25, 50 and 75.
- **External Onboarding.** Access stays on after the end date, extending asks for no reason, and a known email gives no
  warning.
- **Access Certification.** Custom reviews and reassigned items reach nobody, and nothing closes a review at its deadline.
- **Role Mining.** A mined role is missing from the pickers on identities, birthright policies, workflows and SoD policies.
- **Peer Groups.** Groups cannot be created or edited, and groups under five people are not marked on screen.
- **License Governance.** Nothing says what a person loses, and the holder is never asked.

## Settled With the Owner

- **Application setup, API call and attribute mapping drawers** were reworked once and put back. Do not rework them unasked.
- **An application's sync page** lists resources as rows. Every sync covers one kind of resource.
- **SoD resolution** has one version. Earlier ones were deleted and are not coming back.
- **Sidebar** colors and style stay as they are.
