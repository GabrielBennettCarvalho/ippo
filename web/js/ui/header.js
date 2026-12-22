// The bar at the top of every screen.
import { SCREENS } from "../app/navigation.js";
import { esc } from "./html.js";
import { themeOf } from "./theme.js";
import { runText } from "./today.js";
import { resultsList } from "./views/words.js";

const ICONS = {
  sun: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
};

/** The dictionary, at hand on every screen. The Dictionary screen has the same box, only bigger. */
const find = (store) => `
  <div class="find" role="search">
    <input id="search" type="text" autocomplete="off" aria-label="Look up a word in English or Japanese" placeholder="Look up English or Japanese" value="${esc(store.ui.query)}">
    <div class="found"><div id="results">${resultsList(store)}</div><button class="link" data-action="nav" data-to="words">All results</button></div>
  </div>`;

export function header(store) {
  const { state, ui } = store;
  const a = ui.anki.status;
  const label = { ok: "Anki connected", checking: "Looking for Anki", offline: "Anki not running", denied: "Anki blocked this page" }[a];
  const dark = themeOf(state.settings) === "dark";
  const link = (view, name) => {
    const here = ui.view === view;
    return `<button class="link ${here ? "on" : ""}" ${here ? 'aria-current="page"' : ""} data-action="nav" data-to="${view}">${name}</button>`;
  };
  const chip = () => `<button class="run-chip" data-action="to-list" title="Time studied today. Click for today's plan."><span data-run role="timer">${runText(state.today)}</span></button>`;
  return `
    <header class="top">
      <button class="brand" data-action="nav" data-to="home" aria-label="ippo, home">
        <span class="brand-mark">歩</span><span class="brand-word">ippo</span>
      </button>
      ${ui.view === "words" ? "" : find(store)}
      ${SCREENS[ui.view].study && state.today ? chip() : ""}
      <nav>
        ${link("roadmap", "Roadmap")}${link("guide", "Grammar")}${link("speak", "Speak")}${link("tests", "Tests")}${link("words", "Dictionary")}${link("settings", "Settings")}
        <span class="anki-dot ${a}" title="${label}" role="status" aria-label="${label}"><i></i>Anki</span>
        <button class="icon" data-action="theme" aria-label="${dark ? "Switch to light mode" : "Switch to dark mode"}" title="${dark ? "Light mode" : "Dark mode"}">${dark ? ICONS.sun : ICONS.moon}</button>
      </nav>
    </header>`;
}
