---
"@akiga/design-system-app": minor
---

MultiSelect gains `staged`, which holds ticks until Apply. A bar pinned to the menu's foot has Reset on the left, and Cancel and Apply on the right; closing the menu any other way cancels. MultiSelect also gains `selectAll`: a "Select All" row at the top of the menu, separated by a line, that ticks every option or clears them all when everything is ticked, with a dash when only some are. Input `readOnly` placeholders now use secondary text at full strength (about 7.5:1) instead of MUI's 42% fade (about 2.6:1). InfoBanner `title` is optional, for a one-sentence note. The settings modal renames Appearance to Theme (contrast icon), and the account menu reads Profile and Theme.
