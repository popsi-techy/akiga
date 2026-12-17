# PDR-0013: Role mining

- **Status:** Accepted
- **Date:** 2026-12-17
- **Area:** Roles, Directory

## Context

The real product lists mining runs, the roles each one found ("Role 0", "Role 1") and lets an administrator
accept or reject them. It does not say why a role was suggested, what accepting it changes, or whether a role
for the same access already exists. SailPoint sorts candidates by similarity and size, shows how common each
entitlement is and leaves out access everyone has. Ping shows what the people of a candidate share.

## Decision

1. **Mining looks at user identities, not accounts.** A role is assigned to a person, and a role across
   applications only makes sense per person. Role Mining settings now say "identities".
2. **Fixed rules, so a result can be explained.** People are grouped by the access they share. An entitlement
   joins the role when the minimum coverage of the group has it. A person stays with at least half of the role.
3. **Access that 80% of people have is set aside** as Common Access, with a link to birthright policies.
4. **Anyone who fits no role is an outlier**, shown with the closest role.
5. **A suggestion says what it would change:** the direct assignments it replaces and the people who would get
   access they do not have today. Administrators can leave out entitlements and people first.
6. **SoD conflicts and similar roles are shown before the role is created.** They warn; they do not
   block (confirmed by the owner, 2026-12-17).
7. **Creating makes a technical role,** because a technical role bundles entitlements. It needs an owner.
   Assigning it to the people found is a choice.
8. **Rejecting needs a reason** and can be undone. Nobody loses access.
9. **The run form says what a run would find** before it starts.

## Assumptions to confirm

- Should creating a role go through approval?
- After a role is assigned, should the direct assignments it replaces be removed?
- Should a rejected role stay away in later runs?

## Demo data

The directory has too few people for a pattern to repeat, so mining reads its active employees plus 186
generated ones (`role-mining-population.ts`). The generated people have no identity page.

## Impact

`/iga/role-mining`, `src/data/role-mining.ts`, `src/data/created-roles.ts`, the Technical Roles pages, Role
Mining settings copy.
