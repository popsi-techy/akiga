# PDR-0019: A sidebar group opens its own page

- **Status:** Accepted
- **Date:** 2026-12-24
- **Area:** Navigation

## Context

Identities, Roles and Policies in the sidebar only opened a list. They named a place but were not one, and the
identities overview sat one level down as "All Identities". The aim is a sidebar without dropdowns.

## Decision

1. **The name opens a page, the arrow opens the list.** The dropdown stays for now and can be removed later without moving any page.
2. **Identities opens the identities overview.** All Identities is no longer in the list. `/iga/directory/all-identities` still opens it.
3. **Policies and Roles open a page of cards,** one per page in the group, with what it is for and how many records it holds.
4. **The cards come from `navigation.json`,** so the page and the sidebar never differ.
5. **The breadcrumb links to the group's page** when it has one. A group without a `route`, such as My Assets, works as before.

## Impact

`registries/product/navigation.json`, `ProductSidebar`, `ProductTopbar`, `NavGroupPage`, `/iga/identities`, `/iga/policies`, `/iga/roles`.
