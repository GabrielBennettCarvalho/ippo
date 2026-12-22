import { LESSONS } from "../../../data/guide/index.js";
import { kanaOf } from "../../domain/progress.js";
import { LENGTHS } from "../../domain/session.js";
import { button } from "../components.js";
import { esc } from "../html.js";

export function settingsView({ state, ui }) {
  const s = state.settings;
  const a = ui.anki;
  const deckField =
    a.status === "ok" && a.decks.length
      ? `<select name="deck"><option value="">Choose a deck…</option>${a.decks
          .map((d) => `<option ${d === s.deck ? "selected" : ""}>${esc(d)}</option>`)
          .join("")}</select>`
      : `<span class="muted">Open Anki first. <button class="link" data-action="retry-anki">Retry</button></span>`;
  const knows = (script) => state.already.some((i) => kanaOf(LESSONS[i]) === script);
  return `
    <section class="hello"><h1>Settings</h1></section>
    <section class="settings">
      <div class="group">
        <h2>Anki</h2>
        <label class="field"><span>Deck</span>${deckField}</label>
        <div class="targets">
          <span class="field-label">Reviews per session</span>
          ${LENGTHS
            .map((len) => `<label class="field small"><span>${len} min</span><input type="number" min="1" max="999" name="target-${len}" value="${s.targets[len]}"></label>`)
            .join("")}
        </div>
      </div>
      <div class="group">
        <h2>Grammar</h2>
        <label class="field"><span>Current Tae Kim lesson</span>
          <select name="grammarIndex">${LESSONS.map(
            (l, i) => `<option value="${i}" ${i === state.grammarIndex ? "selected" : ""}>${i + 1}. ${esc(l.title)}</option>`,
          ).join("")}</select></label>
      </div>
      <div class="group">
        <h2>Kana</h2>
        ${["hiragana", "katakana"]
          .map((script) => `<label class="check"><input type="checkbox" name="${script}" ${knows(script) ? "checked" : ""}> I already know ${script}</label>`)
          .join("")}
        <label class="check"><input type="checkbox" name="kanaMode" ${s.kanaMode ? "checked" : ""}> Drill kana instead of grammar</label>
        <label class="check"><input type="checkbox" name="romaji" ${s.romaji ? "checked" : ""}> Show romaji under readings</label>
        <label class="field"><span>Kana drill link</span><input type="url" name="kanaUrl" value="${esc(s.kanaUrl)}"></label>
      </div>
      <div class="group">
        <h2>Look</h2>
        <label class="field"><span>Theme</span>
          <select name="theme">${["system", "light", "dark"]
            .map((t) => `<option value="${t}" ${s.theme === t ? "selected" : ""}>${t[0].toUpperCase() + t.slice(1)}</option>`)
            .join("")}</select></label>
      </div>
      <div class="group">
        <h2>Progress</h2>
        <div class="row">${button("copy-progress", "Copy", "ghost")}${button("paste-progress", "Paste", "ghost")}</div>
      </div>
    </section>`;
}
