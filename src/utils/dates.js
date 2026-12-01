// Today (or a given Date) as YYYY-MM-DD in the browser's own timezone.
// Do not use new Date().toISOString().split("T")[0] for "today": that is UTC, which is yesterday in India before 5:30 am.
export const localDateStr = (d = new Date()) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
