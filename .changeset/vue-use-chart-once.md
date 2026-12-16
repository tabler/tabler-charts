---
"@tabler/charts-vue": patch
---

Fixed `useChart()` making its chart twice on mount, which lost listeners added in `onMounted`.
