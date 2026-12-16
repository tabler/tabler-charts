---
"@tabler/charts": patch
---

Fixed dates without a time zone, such as `'2026-01-01'`, showing as the day before in some time zones, with or without `utc`.
