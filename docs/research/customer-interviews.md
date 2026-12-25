# Customer Interviews

Draft for the **User Interviews** tab of the AK IGA doc.

> **Every answer below is a sample.** No one was interviewed. The people and companies are made up to show how a
> useful answer looks. A sample answer can never be the reason for a requirement or a design decision.
> Delete it when the first real answer comes in.

## Who to Ask
Start with companies that already use our identity provider (IdP) and have no governance product. Aim for five
companies, and two people from each where you can: the one who runs it, and one who approves access.

| Person | Why |
|---|---|
| IAM engineer or administrator | Runs the IdP today and would run governance |
| Manager who approves access | Would review access, usually with little time |
| Compliance or internal audit | Knows what proof is asked for |
| IT head or CISO | Decides whether to buy |
| Our support and sales teams | Hear the same complaints from many customers. Ask them first |

## How to Ask
- Ask about the last time something happened, not what they usually do or would do.
- Do not describe our product until the end. People agree with what they are shown.
- Ask one thing at a time, then "What happened next?" or "What made you do that?"
- Do not suggest the reason. "Was that because of the audit?" gives you your own answer back.
- Ask before recording. Write the company as a type and size, not a name, because the doc is shared.
- Try the questions on a teammate first. Allow 45 minutes.

## Questions for an IAM Engineer or Administrator
*Sample answers by a made-up Senior IAM Engineer, Sample Company A: manufacturing, about 4,000 employees, uses our IdP.*

| # | Question | Sample answer | What it helps us decide |
|---|---|---|---|
| 1 | Walk me through your last working day. Which tools did you open? | "The IdP first, then the ticket queue. Most of my morning was access tickets." | What the first screen should show |
| 2 | Tell me about the last person who joined. How did they get their access? | "HR emailed us. I added them to groups in the IdP, and three applications had to be done by hand." | Birthright rules, Provisioning Tasks |
| 3 | Tell me about the last person who left. How did you know all their access was gone? | "I disabled them in the IdP. For applications without single sign-on, I asked each owner. One never replied." | Leaver steps, orphan accounts |
| 4 | When someone last changed teams, what happened to their old access? | "Nothing. We added the new access and nobody asked about the old." | Mover rules, reviews |
| 5 | How did the last access request reach you, and how did it end? | "A chat message from a manager. I asked for an email so there was a record." | Requests and approvals |
| 6 | Tell me about your last access review. What did you send, and what came back? | "A spreadsheet per manager. Most came back with everything approved the same day." | Review page, bulk actions |
| 7 | What did an auditor last ask you for? How long did it take to put together? | "Who approved access to the finance system. It took me about four days." | Reports, evidence package |
| 8 | Has someone ever held two kinds of access they should not have together? How did you find out? | "Yes, creating and paying a vendor. The auditor found it, not us." | SoD detection |
| 9 | Has access ever been changed directly in an application, without you knowing? What happened? | "An application admin added a contractor. We saw it months later." | Out-of-band changes |
| 10 | Which applications are the hardest to manage? Show me one, if you can. | "Two old ones with no API. We get a CSV export every month." | Connectors, file import |
| 11 | Have you looked at a governance product before? What made you start, and what made you stop? | "After the audit. We stopped when we heard how long setup would take." | What blocks buying |
| 12 | What did I not ask that I should have? | "Who looks after all this when I am on holiday." | New questions |

## Extra Questions for IdP Customers
Ask these near the end. They show what would make a customer add governance, and what would stop them.

| Force | Question | Sample answer |
|---|---|---|
| **Push:** what is wrong today | What about access still takes your time, even with the IdP in place? | "Knowing what people can do inside an application. The IdP only tells me they can sign in." |
| **Pull:** what they hope for | If this went well for a year, what would be different? | "I would answer the auditor the same day." |
| **Worry:** what scares them | Think of the last system you added. What went wrong? | "It removed access for people who still needed it. We turned it off for a month." |
| **Habit:** what keeps them there | Who relies on the current spreadsheet or ticket process, and what do they like about it? | "Managers. They know it, and it asks little of them." |
| **Setup** | Which of your user, group and application data in the IdP do you trust as it is? | "Users, yes. Groups, no. Many are old." |
| **Buying** | When you last bought a security tool, who had to agree? | "The CISO, IT, and finance. Finance took the longest." |

## Questions for a Manager Who Approves Access
*Sample answers by a made-up Finance Manager, Sample Company B: retail, about 1,200 employees.*

| # | Question | Sample answer | What it helps us decide |
|---|---|---|---|
| 1 | Tell me about the last request you approved. What did you look at first? | "Who it was. If I know them, I approve." | What the request page shows first |
| 2 | When did you last say no, or want to? What did you need to know? | "I did not know what the role gave them, so I asked IT." | Plain descriptions of access |
| 3 | Tell me about your last access review. Where were you when you did it? | "Between meetings, on the last day." | Length, reminders, saving progress |
| 4 | Was there anything you were unsure about? What did you do? | "Yes. I approved it so nobody would be blocked." | Safe ways to say "not sure" |

## Questions for Compliance or Internal Audit
*Sample answers by a made-up Compliance Lead, Sample Company C: finance, about 2,500 employees.*

| # | Question | Sample answer | What it helps us decide |
|---|---|---|---|
| 1 | What was the last access evidence you asked for? Can you show me what you received? | "A screenshot and a spreadsheet. The dates did not match." | Dates and source on every report |
| 2 | What made you send evidence back? | "It did not show who approved it or when." | What a report must contain |
| 3 | How did you choose which accounts to check? | "A sample of 25 from the full list." | Exports, full population lists |
| 4 | How do you confirm a check ran when it found nothing? | "I ask for the report anyway, with the date on it." | Keeping empty reports as evidence |

## Questions for an IT Head or CISO
*Sample answers by a made-up IT Head, Sample Company A.*

| # | Question | Sample answer | What it helps us decide |
|---|---|---|---|
| 1 | When did access last come up in a leadership meeting? What was asked? | "After the audit: are we sure leavers are removed?" | What the dashboard answers first |
| 2 | How did you answer? | "I asked the team to check by hand." | Reports a leader can read alone |
| 3 | What did you last decide not to buy in this area, and why? | "A governance suite. It needed a consultant to set up." | First-time setup |

## After Each Interview
Write it up the same day.

| Field | What to write |
|---|---|
| Who and when | Role, company type and size, date, who asked |
| What they said | Exact words, two or three quotes |
| What we learned | One line each, marked Confirmed by one person |
| What it changes | The feature, and the assumption it supports or breaks |

One person is a lead, not proof. When three companies say the same thing without being prompted, treat it as a pattern.
That number is our working rule, not a scientific limit.
