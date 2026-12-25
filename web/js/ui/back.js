// The arrow at the top of every screen but the main page.
import { backFrom } from "../app/navigation.js";

/** What each screen is called, here and in the menu. */
export const NAMES = {
  home: "Home",
  guide: "Grammar",
  speak: "Speak",
  check: "Test",
  session: "Session",
  tests: "Tests",
  missed: "What you missed",
  words: "Dictionary",
  roadmap: "Roadmap",
  settings: "Settings",
};

const ARROW = `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 12H4.5M11 5.5 4.5 12l6.5 6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function backArrow(store) {
  if (store.ui.view === "home") return "";
  const name = NAMES[backFrom(store)];
  return `<button class="back" data-action="back" aria-label="Back to ${name}">${ARROW}${name}</button>`;
}
