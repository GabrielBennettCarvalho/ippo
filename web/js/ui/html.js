// Turning values into text that is safe and readable in HTML.

const ENTITIES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };
export const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ENTITIES[c]);

export const num = (n) => Number(n).toLocaleString("en-US");

/** A number of days the way you'd say it. */
export function aboutDays(days) {
  const about = (n, unit) => `about ${n} ${unit}${n === 1 ? "" : "s"}`;
  if (days < 14) return about(days, "day");
  if (days < 60) return about(Math.round(days / 7), "week");
  return days < 548 ? about(Math.round(days / 30.4), "month") : about(Math.round(days / 365), "year");
}

/** Seconds as 09:05. */
export function clock(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const two = (n) => String(n).padStart(2, "0");
  return `${two(Math.floor(s / 60))}:${two(s % 60)}`;
}
