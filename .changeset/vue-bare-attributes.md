---
"@tabler/charts-vue": patch
"@tabler/charts-elements": patch
"@tabler/charts-bootstrap": patch
---

Fixed options written without a value, such as `stacked`, being ignored in Vue, and empty text options read as `true`.
