# Identity risk score: research and scoring model

Version 2, 2026-12-24. For the **Risk Score** on an internal identity. **Built** the same day, see
[PDR-0018](../product/12-decisions/0018-risk-score-starts-from-the-worst-problem.md). "Today" below means the score before that.

This report answers three questions: what other products do, what makes an identity risky, and how we should score it. The
points come from our judgment and were **tested on the 12 active people in our sample data**. They are a starting point, not an industry standard.

Previous rules: [PDR-0012](../product/12-decisions/0012-identity-risk-score.md). Current rules: `apps/design-system/src/data/identity-risk.ts`.

---

## 1. Summary

**Keep** what we already do better than most: every point is published and has a reason behind it.

**Change** three things that testing showed are wrong today:

| Problem | Proof from our sample data |
|---|---|
| Very different people get the same score | Hana Kim has 27 high-risk items and Henry Taylor has 6. Both score **45** |
| One severe problem looks harmless | One Critical SoD violation alone gives **30**, Medium |
| Some risks are not counted | Access granted outside the product, and overdue reviews, add nothing |

**The new model in one line:** start from the worst problem, then add points from four categories.

> **Risk Score = starting level + (100 − starting level) × points ÷ 100**

| Category | Maximum | Question it answers |
|---|---|---|
| **Access & Entitlement Posture** | 65 | What can they do? |
| **Activity & Drift** | 20 | Is access unused, or changed outside our control? |
| **Governance & Review Hygiene** | 10 | Is anyone checking it? |
| **Identity & Lifecycle Context** | 5 | Is someone responsible for this person? |

With it, Hana scores 55 and Henry 46, and one Critical SoD violation gives 62, High (out-of-band changes left out, see
[section 6](#6-test-results)).

---

## 2. What the score is, and is not

**It measures exposure:** how much damage is possible, and how well the access is controlled. NIST describes risk as a mix of
[impact and likelihood](https://csrc.nist.gov/glossary/term/risk). Our score covers impact well and likelihood only partly.

**It does not detect an attack.** A score of 80 does not mean the account is compromised. That needs sign-in data we do not have yet.

**It ranks. It does not enforce.**

| Use the score for | Use a fixed rule for |
|---|---|
| Sorting lists, choosing who to review first, adding an approval level | An active SoD violation, an ended contract, a leaver with a live account |
| "Who should we look at first?" | "This must be handled, whatever the score" |

A fixed rule must never wait for a score to be high enough.

---

## 3. What other products do

### What gets a score?

| Vendor | What gets a score | Scale | Based on |
|---|---|---|---|
| **Ours** | Person | 0–100 | Access, SoD, peers, unused accounts |
| **SailPoint IdentityIQ** | Person | 0–1000 | Access, policy violations, certification history |
| **SailPoint cloud** | Person, only if an outlier | 0–100 | How unusual the access is |
| **Omada** | Person | No fixed scale | Their highest-risk item, plus tags on the person or department |
| **Saviynt** | Each access decision (Trust Score, **high is good**) | Example shows 12, 19 and 90 | Peers, SoD, how critical the access is |
| **Okta** | Person | Low, Medium, High | Sign-in and threat signals, not access |
| | Each item in an access review | Low, Medium, High | SoD, use, past decisions, how it was assigned, job changes |
| **Zluri** | Application | 1–5 | Scopes, compliance, outside security grades, breaches |
| | Person: advertised, no scale or method found | – | Privilege, blast radius, activity (marketing) |
| **Microsoft Defender** | Person | 0–100 | Alerts, admin roles, how critical the person is |
| **Sophos** | Person | 0–10 | MFA, leaked passwords, admin roles, profile |

**The pattern:** governance products score access. Security products score the chance of an account being attacked. No
vendor we read combines both in one explained score.

**The pattern:** governance products score access. Security products score the chance of an account being attacked. No vendor
we read combines both in one explained score.

### Governance products

| | Ours | SailPoint IdentityIQ | SailPoint cloud | Saviynt | Okta (reviews) | Zluri | Omada |
|---|---|---|---|---|---|---|---|
| SoD | **Yes** | Yes | – | Yes | Yes | For approvers | – |
| High-risk access | **Yes** | Yes | – | Yes | Yes | For approvers | Yes |
| Peer comparison of access | **Yes** | – | Yes | Yes | – | For approvers | – |
| Unused access | **Yes** | Application score only | – | – | Yes | Advertised | – |
| Review history | No | **Yes** | – | – | **Yes** | Past requests | – |
| How access was given | No | – | Partly | – | **Yes** | – | – |
| Job change | No | – | – | – | **Yes** | – | – |
| Reasons shown | **Yes, with points** | Yes | Yes | Yes | Yes | Yes | – |
| Action from the score | No | – | **Start a certification** | **Approve low-risk access** | **Start a campaign** | Advertised | Choose who is reviewed |
| Trend | No | – | Total count only | For AI agents | – | Advertised | – |
| Administrator can change it | No | **Yes** | – | **Yes** | Partly | Manual override (applications) | **Yes** |

### Security products

| | Ours | Microsoft Defender | Sophos |
|---|---|---|---|
| MFA, leaked passwords | No | Through alerts | **Yes** |
| Trend per person | No | **Yes** | – |
| Comparison with the organization | No | **Yes, percentile** | – |
| What lowers the score | Accepted SoD risk only | Time, or a reset | **Yes, listed beside what raises it** |
| Last updated time | No | For account risk levels | **Yes** |
| Action from the score | No | **Disable accounts, revoke sessions and more** | Fix list in the docs |

### Worth learning from

| Vendor | Idea |
|---|---|
| **Okta** | High if access was **left unreviewed in the last two campaigns**. Medium if it was **revoked and then given again**. Also flags access assigned directly when most people get it through a group, and a department change since the last approval |
| **Saviynt** | Shows the score **beside each decision** in reviews and requests, with its reasons |
| **SailPoint IdentityIQ** | Lowers or raises each item by its review state: never certified, approved, exception expired, waiting for removal |
| **SailPoint cloud** | Turns an outlier into a certification in one click. An ignored person comes back if their access changes a lot |
| **Omada** | Starts from the **worst item**, so one very risky item is never averaged away |
| **Microsoft** | Percentile and trend beside the score |
| **Sophos** | Two lists: what **raises** the score and what **lowers** it |

### Briefly checked

| Vendor | What we found | Evidence |
|---|---|---|
| Veza | Starts from the highest risk and adds points for lower ones | Vendor blog, partly readable |
| One Identity Manager | Takes the **highest** single risk, then adjusts it. Approved exceptions, approved reviews and mitigating controls lower it. A disabled person with a live account raises it | Official guide 9.1.3 |
| Oracle Identity Governance | Risk depends on how access was given and the last certification decision | Official docs |
| CrowdStrike | Likelihood that an account is breached. Factors not public | Marketing page |

### What we take from this

1. **Start from the worst problem.** One Identity and Omada use the highest risk, not an average. Veza appears to as well.
2. **Let a review change the risk.** SailPoint IdentityIQ and One Identity lower it after an approved review. Okta raises it when a review is missed.
3. **Judge unused access by its power.** Okta rates an unused account Low and an unused admin account High.
4. **Publish the weights.** Most vendors do not. This is our advantage.

---

## 4. Which factors to use

Every factor had to pass four checks:

1. It says something about **this person's** access, not about someone else's work.
2. It can be **fixed**.
3. It can be **explained** in one sentence.
4. We can **measure** it.

**When:** v1 = now. v2 = needs new data or settings. v3 = needs an outside integration.

### A. Access & Entitlement Posture

| Factor | Why it is a risk | Evidence | When |
|---|---|---|---|
| **SoD Policy Violations** | One person can complete and hide a harmful action | NIST AC-5, SailPoint IdentityIQ, One Identity, Okta | v1 |
| **High-Risk Access** | More powerful access means more damage | SailPoint IdentityIQ, Omada, Microsoft, Sophos | v1 |
| **Peer Outliers** | Access that few similar people have is often left over or a mistake | SailPoint cloud, Saviynt | v1 |
| Permanent high-risk access | Access that never ends is rarely questioned | Your research. No vendor score we read | v2 |
| Amount of access | More accounts mean more to protect | SailPoint cloud, One Identity | Not scored: High-Risk Access covers the part that matters |

### B. Activity & Drift

| Factor | Why it is a risk | Evidence | When |
|---|---|---|---|
| **Unused Accounts** | Nobody needs it, and nobody would notice if it were misused | PCI DSS 8.2.6, CIS 5.3, NIST AC-2(3), Okta, Microsoft | v1 |
| **Out-of-Band Access** | Access was granted in the app without approval | Oracle sets risk by how access was given | v1 |
| Unusual sign-ins, leaked passwords, no MFA | The account may be easier to attack, or already attacked | Sophos, Microsoft, Okta | v3 |
| Emergency access use | Often legitimate, but should be checked afterwards | Your research. No vendor score we read | v2, as a fixed rule |

### C. Governance & Review Hygiene

| Factor | Why it is a risk | Evidence | When |
|---|---|---|---|
| **Overdue Reviews** | Nobody confirmed the access is still needed | PCI DSS 7.2.4 (every six months), NIST AC-6(7), Okta, SailPoint IdentityIQ | v1 |
| Access revoked, then given again | The first decision may have been bypassed | Okta | v2 |
| Repeated exceptions or extensions | A temporary risk becomes permanent | SailPoint IdentityIQ (expired exceptions) | v2 |

### D. Identity & Lifecycle Context

| Factor | Why it is a risk | Evidence | When |
|---|---|---|---|
| **No Active Manager** | Nobody is responsible for reviewing the person's access | Sophos | v1 |
| Department or job change | Old access is kept after a move | NIST PS-5, Okta | v2 |
| Disabled person with a live account | A leaver can still get in | One Identity, NIST AC-2(3), CISA | v1, as a fixed rule |
| Ended contract or no sponsor (external) | Access outlives its reason | NIST AC-2(3) | v2, as a fixed rule |

### Unused accounts: the evidence

Unused does not mean someone else is using the account. It means a door nobody needs is still open.

- **PCI DSS 8.2.6:** remove or disable inactive accounts within **90 days**. Our limit matches this.
- **CIS 5.3:** delete or disable dormant accounts after **45 days**.
- **It happens:** in 2024, CISA described an attacker entering a US state government network through a **former employee's
  administrator account** that was not disabled when they left ([AA24-046A](https://cisa.gov/news-events/cybersecurity-advisories/aa24-046a)).

| Vendor | How it treats unused accounts | Days | Level |
|---|---|---|---|
| [Okta posture detections](https://help.okta.com/ispm/en-us/content/topics/ispm/supported-detections.htm) | Ranks them by what the account can do | Not stated | Unused account **Low**. Unused admin account **High**. Unused admin account with an old password and no MFA **Critical** |
| [Okta access reviews](https://help.okta.com/oie/en-us/content/topics/identity-governance/access-certification/sec-access-review/understand-prioritization.htm) | A reason to review the access first | 90 | High |
| [SailPoint IdentityIQ](https://documentation.sailpoint.com/identityiq/help/application_configuration/configure/using_edit_application_page/risk_tab.html) | Dormant accounts raise the **application's** score | 30, can be changed | Not stated |
| [Microsoft Defender for Identity](https://learn.microsoft.com/en-us/defender-for-identity/security-posture-assessments/accounts) | Recommends removing them | 90. 180 for sensitive groups | Not stated |

**No vendor we read clearly adds unused accounts to a person's own score, as ours does.** SailPoint IdentityIQ has an "inactive
user" part (500 by default), but it seems to mean a person marked inactive, not an account without sign-ins.


**Decision:** keep Unused Accounts as a factor, but score each account by the access it has.

### Left out on purpose

| Signal | Why not |
|---|---|
| Employee, contractor or vendor | A contractor with little access is not riskier than an administrator. Score the ended contract, not the label |
| Job title, department, city, time in the company | Scores who someone is. Hard to defend as fair, and nobody can fix it |
| Failed or rejected access requests | Asking is not a risk. It would teach people not to ask |
| Failed provisioning, manual tasks | A system problem, not this person's. **Exception:** a failed removal leaves access live, so it is counted |
| Reviewers who approve everything | The reviewer's behavior. It belongs in a report about reviewers |
| Access rejected in a review | Rejecting removes the access, so there is nothing left to score |
| Orphan accounts | They belong to nobody, so they cannot be in a person's score. They need their own list |

---

## 5. The scoring model

### Step 1: add the points

| Category | Factor | Maximum | Points |
|---|---|---|---|
| **Access & Entitlement Posture** (65) | SoD Policy Violations | 30 | Worst violation: 24 Critical, 16 High, 8 Medium, 4 Low. Each further one: 3 |
| | High-Risk Access | 25 | By amount, see the table below |
| | Peer Outliers | 10 | By amount, see the table below |
| **Activity & Drift** (20) | Unused Accounts | 10 | Each account by its highest access: 6 Critical, 4 High, 1 other |
| | Out-of-Band Access | 10 | Each grant not reviewed yet: 6 Critical, 4 High, 1 other |
| **Governance & Review Hygiene** (10) | Overdue Reviews | 10 | 5 for each item past its review date with no decision |
| **Identity & Lifecycle Context** (5) | No Active Manager | 5 | 5. Not for people at the top of the company |

High-Risk Access and Peer Outliers use steps, so 27 items never look the same as 6:

| High-Risk Access: 3 per Critical item, 1 per High item | Points | | Peer Outliers: 3 if fewer than 25% of peers have it, 1 if fewer than 50% | Points |
|---|---|---|---|---|
| 1–2 | 5 | | 1–2 | 2 |
| 3–5 | 10 | | 3–7 | 4 |
| 6–11 | 15 | | 8–19 | 6 |
| 12–23 | 20 | | 20–39 | 8 |
| 24 or more | 25 | | 40 or more | 10 |

### Step 2: find the starting level

| Starting level | When any of these is true |
|---|---|
| **50** (High) | An open Critical SoD violation · an unused account with Critical access · Critical access granted outside the product and not reviewed |
| **25** (Medium) | Any Critical entitlement or role · an open High SoD violation · an unused account with High access · High access granted outside the product and not reviewed |
| **0** (Low) | None of these |

**Added after version 2:** each further problem from the first row starts the score 10 higher, up to 70. What comes next is in the
[identity risk score plan](../product/05-business-rules/identity-risk-score-plan.md).

### Step 3: combine

> **Risk Score = starting level + (100 − starting level) × points ÷ 100**

The worst problem sets the floor. Everything else moves the score up from there, so it never passes 100 and people with the
same worst problem can still be ranked.

**Example, Liam Turner** (one open Critical SoD violation, 4 Critical and 3 High items):

| Step | Result |
|---|---|
| Points | SoD 24 + High-Risk Access 20 + Peer Outliers 6 = **50** |
| Starting level | **50**, because of the Critical violation |
| Score | 50 + (50 × 50 ÷ 100) = **75, Critical** |
| After resolving the violation | Points 26, starting level 25: 25 + (75 × 26 ÷ 100) = **45, Medium** |

### What lowers the score

- **Fixing the cause** always counts in full, and straight away.
- **An accepted SoD risk** counts half until it ends, and a Critical one starts at 25 instead of 50. One Identity also lowers
  the risk of an approved exception.
- **A mitigating control** (v2) lowers only the violation it covers, never the whole score.
- **Time alone lowers nothing.** Risky access stays risky until someone acts.

### Rules for missing data

- A factor we cannot measure adds **0** and reads **Not measured**, never "No problems".
- Overdue Reviews starts after an item's **first review is due**. Otherwise everyone looks risky on the day a customer starts.
- Peer groups with fewer than 5 members are skipped, as today.

---

## 6. Test results

### People in our sample data

| Person | Today | New, without out-of-band | New, all factors |
|---|---|---|---|
| Liam Turner | 74 High | **75 Critical** | 75 Critical |
| Hana Kim | 45 Medium | **55 High** | 75 Critical |
| Bob Smith | 43 Medium | 47 Medium | 70 High |
| Marcus Lee | 45 Medium | 46 Medium | 52 High |
| Henry Taylor | 45 Medium | 46 Medium | 68 High |
| Emily Davis | 28 Medium | 42 Medium | 44 Medium |
| Nathan Green | 30 Medium | 41 Medium | 66 High |
| Frank Wilson | 25 Medium | 37 Medium | 43 Medium |
| Catherine Brown | 27 Medium | 37 Medium | 63 High |
| Priya Sharma | 15 Low | 21 Low | 66 High |
| Sofia Rossi | 10 Low | 16 Low | 18 Low |
| Grace Lee | 27 Medium | 14 Low | 62 High |

**What this shows**
- Hana now stands apart from Henry and Marcus. All three score 45 today.
- Grace drops to Low: one High item and no Critical ones.
- This test gave Hana, Priya, Emily and Sofia 5 points for having no manager. They lead teams, so the built score leaves them out.
- **As built,** with everyday out-of-band changes in the sample, 3 of 12 are High or above: Liam 75, Bob 70 and Hana 55.
- **Use the middle column to judge the model.** Our prototype creates out-of-band changes for almost everyone, so 9 of 12
  people reach High or Critical in the last column. A real company should not look like that. If it does, the changes are the problem.

### Test cases

| Case | Today | New | Four-category average* |
|---|---|---|---|
| One Critical SoD violation, nothing else | 30 Medium | **62 High** | 15 Low |
| One High SoD violation | 20 Low | **37 Medium** | 10 Low |
| One Critical entitlement that peers also have | 6 Low | **33 Medium** | 6 Low |
| Ten Critical entitlements | 25 Medium | **44 Medium** | 15 Low |
| One unused basic account | 5 Low | **1 Low** | 1 Low |
| One unused administrator account | 11 Low | **58 High** | 14 Low |
| Worst possible access, everything else fine | 85 Critical | **83 Critical** | 40 Medium |

\* The weights from the supplied research (40% access, 20% lifecycle, 25% drift, 15% governance) applied to our points, before its overrides.

### Before customers see it

1. Run it on real data without showing the score.
2. Aim for about **1 in 10 people or fewer** at High or Critical. More than that and nobody acts on it. This target is our judgment.
3. Ask a security lead to rank 20 people by hand, then compare.
4. Record every change to the points: who, when and why.

---

## 7. How the supplied research was used

Its four categories and its main principle, **separate the score from fixed rules**, are the base of this model. Some parts were changed:

| Supplied idea | What we did | Why |
|---|---|---|
| Four categories | **Adopted**, with clearer names for the drift group | They are easy to explain and complete |
| Tier plus the top 2–3 reasons | **Adopted** | It tells people what to do |
| Fixed overrides for critical cases | **Adopted and extended** as the starting level | A forced minimum alone put 8 of our 12 people on exactly 50 in a first test. The starting level keeps them ranked |
| Weighted average of categories | **Replaced** | It hides severe problems: the worst possible access gives only 40, Medium |
| Weights 40 / 20 / 25 / 15 | **Changed** to 65 / 20 / 10 / 5 | We found no source for them, and they give most weight to data we do not have yet |
| Up to 30% off the whole score for controls | **Changed** to the affected item only | MFA does not make an SoD violation safer. It could turn 80, Critical, into 56 |
| Contractor type, rejected requests, reviewer habits | **Left out** | See "Left out on purpose" |

Its statements about SailPoint IdentityIQ (weighted parts with compensating factors) and Okta (sign-in context) match the vendor pages we read.

---

## 8. What the card should show

1. **Score and level**, with the starting reason: "High because of 1 Critical SoD violation".
2. **The top three reasons** in plain words: "1 Critical SoD violation · 4 Critical entitlements · 1 overdue review".
3. **The four categories**, each opening to its factors, points and items.
4. **What to Fix First:** up to three actions, each with the new score. For Liam: "Resolve the Data Handling Policy violation, 75 → 45".
5. **One comparison line** and the **last updated time**.

Because of the steps, one small fix may not move the score. The card should then suggest the group of fixes that does, such as
"Remove 2 Critical entitlements".

---

## 9. Rollout

| Phase | What | Needs |
|---|---|---|
| **v1** | The seven factors, the starting level, the card, fixed rule for a disabled person with a live account | Data we already have |
| **v2** | Trend over 90 days, settings for the points, job changes, permanent access, mitigating controls, external identities | Daily saved scores, a settings page, end dates |
| **v2** | Score shown in reviews and requests, and used to choose who is certified | Changes to those screens |
| **v3** | Sign-In Security as a separate score: MFA, leaked passwords, unusual sign-ins | Entra ID, Okta or miniOrange sign-in |

**Limits today:** the points have not been checked against real incidents, the sample has only 12 active people, and dates
such as the last sign-in are generated.

---

## 10. Decisions

The build follows these recommendations.

| # | Question | Our recommendation |
|---|---|---|
| 1 | Start from the worst problem instead of only adding points? | Yes |
| 2 | Use the four categories with 65 / 20 / 10 / 5? | Yes, then adjust after real data |
| 3 | Can unreviewed out-of-band Critical access make someone High on its own? | Yes. It is unapproved powerful access |
| 4 | Can administrators change the points? | Not in v1 |

Still open: the fixed rule for a disabled person with a live account.

---

## 11. Sources and confidence

Strongest: SailPoint cloud, Okta, Microsoft, Sophos, Omada, One Identity and Zluri's application score. Weakest: Saviynt,
Zluri's identity score, Veza and CrowdStrike.

**Read directly, official docs**
- SailPoint cloud: [Identity Outliers](https://documentation.sailpoint.com/saas/help/ai/access_insights/outliers.html)
- SailPoint IdentityIQ: [Risk tab](https://documentation.sailpoint.com/identityiq_83/help/identitymgmt/viewdetailrisk.html)
- Microsoft: [Defender identity page](https://learn.microsoft.com/en-us/defender-xdr/investigate-users),
  [Entra risky users](https://learn.microsoft.com/en-us/entra/id-protection/concept-risky-user-report)
- Sophos: [Identity Risk Score](https://docs.sophos.com/central/customer/help/en-us/ManageYourProducts/ITDR/ITDRRiskScore/)
- Omada: [Risk calculation](https://documentation.omadaidentity.com/docs/theoretical-overview/risk/risk-calculation/),
  [Risk levels](https://documentation.omadaidentity.com/docs/theoretical-overview/risk/risk-levels/)
- Okta: [Identity Threat Protection](https://help.okta.com/oie/en-us/content/topics/itp/overview.htm),
  [changing a person's risk level](https://help.okta.com/oie/en-us/content/topics/itp/manual-actions.htm),
  [review priority](https://help.okta.com/oie/en-us/content/topics/identity-governance/access-certification/sec-access-review/understand-prioritization.htm),
  [posture detections](https://help.okta.com/ispm/en-us/content/topics/ispm/supported-detections.htm)
- Zluri: [Threat and Risk Level Calculation](https://help.zluri.com/docs/threat-and-risk-level-calculation),
  [User Management](https://help.zluri.com/docs/user-management)
- One Identity: [Risk Assessment Administration Guide 9.1.3, pages 14–15](https://support-public.cfm.quest.com/75701_OneIM_RiskAssessment_Administration.pdf)
- Microsoft: [Defender for Identity account assessments](https://learn.microsoft.com/en-us/defender-for-identity/security-posture-assessments/accounts)
- SailPoint IdentityIQ: [Composite scoring](https://documentation.sailpoint.com/identityiq_83/help/risk/idcompscoringtab.htm)
- Oracle: [Risk Configuration](https://docs.oracle.com/en/middleware/idm/identity-governance/12.2.1.3/omhlp/risk-configuration.html)

**Standards and incidents**
- NIST SP 800-53, through csf.tools: [AC-2](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-2/),
  [AC-2(3)](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-2/ac-2-3/), [AC-5](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-5/),
  [AC-6(7)](https://csf.tools/reference/nist-sp-800-53/r5/ac/ac-6/ac-6-7/), [PS-5](https://csf.tools/reference/nist-sp-800-53/r5/ps/ps-5/)
- NIST: [definition of risk](https://csrc.nist.gov/glossary/term/risk)
- PCI: [inactive account FAQ](https://pcisecuritystandards.org/faq/articles/Frequently_Asked_Question/what-is-an-inactive-user-account-as-used-in-pci-dss-requirement-8).
  Requirements [8.2.6](https://withpci.pages.dev/requirements/8/8.2/8.2.6) and [7.2.4](https://withpci.pages.dev/requirements/7/7.2/7.2.4)
  were read on a third-party copy. Check the official document before using them in an audit
- CIS: [Control 5](https://cas.docs.cisecurity.org/en/latest/source/Controls5/)
- CISA: [AA24-046A](https://cisa.gov/news-events/cybersecurity-advisories/aa24-046a) (read as a search excerpt)

**Read in part, or through a summary**
- SailPoint IdentityIQ: [Identity Risk Score Configuration](https://documentation.sailpoint.com/identityiq/help/risk_score_management/identity_risk_score.html),
  [Viewing risk scores](https://documentation.sailpoint.com/identityiq/help/risk_score_management/view_app_identity_risk_score.html)
- Secureworks: [Identity Risk Score](https://docs.taegis.secureworks.com/identity/identity_risk_score/)
- Veza: [Risk 2.0](https://veza.com/blog/risk-2-0-identity-risk-scoring-dashboard/) (the scoring section could not be
  read; its scoring method comes from a search excerpt)

**Search excerpts only**
- Saviynt: a forum reply says its older **user** risk score is half-finished and due for removal. The forum refused access, so confirm
  it with Saviynt before relying on it

**Marketing, lower confidence**
- Saviynt: [Intelligence solution guide](https://saviynt.com/hubfs/Saviynt%20Intelligence%20SG%202024_0903.pdf),
  [Intelligence page](https://saviynt.com/intelligence), [Identity Trust Center](https://saviynt.com/products/identity-trust-center),
  [analytics post, 2017](https://saviynt.com/blog/infusing-analytics-and-intelligence-to-improve-identity-governance)
- Zluri: [Identity posture page](https://www.zluri.com/products/identity-security-posture-management),
  [Contextual risk insights](https://www.zluri.com/blog/contextual-risk-insights)
- Okta: [risk-based campaigns](https://www.okta.com/blog/identity-security/risk-based-identity-governance-okta-workflows/),
  [ITP results](https://www.okta.com/en-nl/blog/identity-security/okta-itp-real-world-results/)
- CrowdStrike: [Zero Trust Risk Score](https://www.crowdstrike.com/en-us/resources/white-papers/falcon-zero-trust-risk-score/)

**Not covered:** Saviynt's product docs are not public. Zluri's older article on its formula needs a support login. No product was used
hands-on, so screens may show more than the docs say.
