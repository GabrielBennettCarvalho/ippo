// One part of a lesson, on the grammar screen and in a session.
import { LESSONS } from "../../data/guide/index.js";
import { readingAt } from "../app/grammar.js";
import { button, outsideLink } from "./components.js";
import { esc } from "./html.js";

export function reader(store) {
  const { state, ui } = store;
  const { lesson, part } = readingAt(store);
  const { chapter, title, parts } = LESSONS[lesson];
  const inSession = ui.view === "session";
  const data = ui.lessons[lesson];
  const head = `
    <p class="lesson"><span class="muted">${esc(chapter)} · ${lesson + 1}/${LESSONS.length}</span><strong>${esc(title)}</strong></p>
    <div class="pips" role="img" aria-label="Part ${part + 1} of ${parts}">${Array.from({ length: parts }, (_, i) => `<i class="${i <= part ? "on" : ""}"></i>`).join("")}</div>`;
  if (!data) return `<article class="reader">${head}<p class="muted">…</p></article>`;
  if (data === "failed")
    return `<article class="reader">${head}<p>The lesson didn't load. Is ippo still running?</p>
      <div class="row">${button("read-retry", "Try again", "ghost")}</div></article>`;
  const now = data.parts[Math.min(part, data.parts.length - 1)];
  const last = part + 1 >= parts;
  const rows = now.words.split("<li>").length - 1;
  return `
    <article class="reader">
      <div class="reader-head">
        ${head}
        ${state.lookedUp ? "" : `<p class="tip">Click a Japanese word to see what it means. On a button, right-click it.</p>`}
        ${now.title === title ? "" : `<h2>${esc(now.title)}</h2>`}
      </div>
      <aside class="reader-side">
        ${inSession ? "" : outline(data.parts, part)}
        ${now.words ? `<section class="part-words" style="--rows:${rows}"><h3>Vocabulary</h3>${now.words}</section>` : ""}
      </aside>
      <div class="reader-text">
      <div class="guide">${now.html}</div>
      <div class="row">
        <button class="btn primary" data-action="read-next">${last ? "Finish lesson" : "Next part"}</button>
        ${inSession ? button("read-stop", "Stop here for today", "ghost") : ""}
        ${part > 0 ? `<button class="link" data-action="read-back">Previous part</button>` : ""}
      </div>
      <p class="credit">From ${outsideLink("https://guidetojapanese.org/learn/grammar", "Tae Kim's Guide to Learning Japanese")},
        ${outsideLink("https://creativecommons.org/licenses/by-nc-sa/3.0/us/", "CC BY-NC-SA 3.0")}. Reformatted into short parts.</p>
      </div>
    </article>`;
}

/** The lesson's parts by name. Only shown where there's room beside the text. */
const outline = (parts, at) => `
  <nav class="outline" aria-label="Parts of this lesson">
    <h3>In this lesson</h3>
    <ol>${parts
      .map((p, i) => `<li><button class="pick" ${i === at ? 'aria-current="true"' : ""} data-action="open-part" data-i="${i}">${esc(p.title)}</button></li>`)
      .join("")}</ol>
  </nav>`;
