// The bar at the top of every screen.
import { themeOf } from "./theme.js";

const ICONS = {
  sun: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
};

export function header({ state, ui }) {
  const a = ui.anki.status;
  const label = { ok: "Anki connected", checking: "Looking for Anki", offline: "Anki not running", denied: "Anki blocked this page" }[a];
  const dark = themeOf(state.settings) === "dark";
  const link = (view, name) =>
    `<button class="link ${ui.view === view ? "on" : ""}" ${ui.view === view ? 'aria-current="page"' : ""} data-action="nav" data-to="${view}">${name}</button>`;
  return `
    <header class="top">
      <button class="brand" data-action="nav" data-to="home" aria-label="ippo, home">
        <span class="brand-mark">歩</span><span class="brand-word">ippo</span>
      </button>
      <nav>
        ${link("roadmap", "Roadmap")}${link("guide", "Grammar")}${link("words", "Words")}${link("settings", "Settings")}
        <span class="anki-dot ${a}" title="${label}" role="status" aria-label="${label}"><i></i>Anki</span>
        <button class="icon" data-action="theme" aria-label="${dark ? "Switch to light mode" : "Switch to dark mode"}" title="${dark ? "Light mode" : "Dark mode"}">${dark ? ICONS.sun : ICONS.moon}</button>
      </nav>
    </header>`;
}
