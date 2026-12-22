import { isSaved, romajiOf } from "../../domain/words.js";
import { outsideLink } from "../components.js";
import { gloss } from "../gloss.js";
import { esc } from "../html.js";

function wordRow(w, button, settings) {
  const latin = romajiOf(w, settings);
  return `<li><div><b class="jp">${esc(w.word)}</b>${w.reading ? `<span class="jp">${esc(w.reading)}</span>` : ""}${latin ? `<span class="romaji">${esc(latin)}</span>` : ""}<p>${esc(w.meanings.join(" / "))}</p></div>${button}</li>`;
}

/** Also drawn on its own while you type. */
export function resultsList({ state, ui }) {
  if (!ui.query.trim()) return "";
  if (!ui.results) return `<p class="muted">…</p>`;
  if (!ui.results.length) return `<p class="muted">Nothing found for “${esc(ui.query)}”.</p>`;
  return `<ul class="word-list">${ui.results
    .map((w, i) => wordRow(w, `<button class="btn ghost sm" data-action="keep" data-i="${i}">${isSaved(state.saved, w) ? "Remove" : "Save"}</button>`, state.settings))
    .join("")}</ul>`;
}

export function wordsView(store) {
  const { state, ui } = store;
  return `
    <section class="hello"><h1>Words <span class="jp h1-jp" ${gloss("たんごちょう", "vocabulary notebook")}>単語帳</span></h1></section>
    <input id="search" class="input" type="text" autocomplete="off" aria-label="Search the dictionary" placeholder="Search in English or Japanese" value="${esc(ui.query)}">
    <div id="results">${resultsList(store)}</div>
    <h2 class="saved-head">Saved <span class="muted">${state.saved.length}</span></h2>
    ${
      state.saved.length
        ? `<ul class="word-list">${state.saved
            .map((w) => wordRow(w, `<button class="link" data-action="forget" data-word="${esc(w.word)}" data-reading="${esc(w.reading)}" aria-label="Remove ${esc(w.word)}">Remove</button>`, state.settings))
            .join("")}</ul>`
        : `<p class="muted">Click any Japanese word in ippo and save it. It shows up here.</p>`
    }
    <p class="credit">Dictionary: ${outsideLink("https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project", "JMdict")} by the EDRDG,
      ${outsideLink("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0")}.</p>`;
}
