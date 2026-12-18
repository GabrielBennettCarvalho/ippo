// The saved state, in this browser's localStorage.
// index.html reads the same keys for the theme; change them together.
const KEY = "ippo.v1";
const OLD_KEYS = ["hidari.v1"]; // earlier name of the app; progress carries over

/** What was saved last, or {} if there's nothing readable. */
export function read() {
  try {
    const raw = localStorage.getItem(KEY) ?? OLD_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
    return JSON.parse(raw) || {};
  } catch {
    return {};
  }
}

export const write = (state) => localStorage.setItem(KEY, JSON.stringify(state));

/** Calls back when another ippo tab has saved something. */
export const onChange = (callback) => addEventListener("storage", (e) => e.key === KEY && callback());
