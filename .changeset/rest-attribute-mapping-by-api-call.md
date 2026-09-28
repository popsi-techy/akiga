---
"@akiga/design-system-app": patch
---

REST/API connectors now map attributes per API call. Advanced → Attribute mapping shows the same event catalog as Connection configuration (every inbound/outbound event type, shown whether or not a call is configured in it); each row reports how many API calls that event has to map. Opening one opens a drawer that mirrors the connection-configuration drawer: a left rail of that event's API calls the admin switches between, with the mapping table bound to the selected call. Connection configuration gains an info banner noting those inbound calls are the source list for attribute mapping. SCIM/AD/Adobe apps are unchanged (single push, no call to pick).
