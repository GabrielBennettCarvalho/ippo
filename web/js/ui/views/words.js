import { romajiOf } from "../../domain/words.js";
import { outsideLink } from "../components.js";
import { gloss } from "../gloss.js";
import { esc } from "../html.js";

function wordRow(w, settings) {
  const latin = romajiOf(w, settings);
  const reading = w.reading ? `<span class="jp">${esc(w.reading)}</span>` : "";
  const romaji = latin ? `<span class="romaji">${esc(latin)}</span>` : "";
  return `<li><div><b class="jp">${esc(w.word)}</b>${reading}${romaji}<p>${esc(w.meanings.join(" / "))}</p></div></li>`;
}

/** Also drawn on its own while you type. */
export function resultsList({ state, ui }) {
  if (!ui.query.trim()) return "";
  if (!ui.results) return `<p class="muted">…</p>`;
  if (!ui.results.length) return `<p class="muted">Nothing found for “${esc(ui.query)}”.</p>`;
  return `<ul class="word-list">${ui.results
    .map((w) => wordRow(w, state.settings))
    .join("")}</ul>`;
}

export function wordsView(store) {
  const { ui } = store;
  return `
    <section class="hello"><h1>Dictionary <span class="jp h1-jp" ${gloss("じしょ", "dictionary")}>辞書</span></h1></section>
    <input id="search" class="input" type="text" autocomplete="off" aria-label="Search the dictionary" placeholder="Search in English or Japanese" value="${esc(ui.query)}">
    <div id="results">${resultsList(store)}</div>
    <p class="credit">Dictionary: ${outsideLink("https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project", "JMdict")} by the EDRDG,
      ${outsideLink("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0")}.</p>`;
}
