---
"@akiga/design-system-app": minor
---

Application Configure tab: two sections instead of three. REST apps map each API call's fields on a new Attribute mapping tab in the call's drawer; the separate Attribute mapping page is gone. SCIM/UMAPI/AD apps run or pause each event with a switch on Attribute mapping; the separate Manage connections page is gone. On both, Identity classification is a white nested sub-row under the account-import event (Accounts Fetch / User import) that opens IdentityClassificationDrawer. Removed AdvancedAttributeMappingPanel, RestAttributeMappingDrawer and ManageConnections.
