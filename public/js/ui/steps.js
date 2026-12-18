// What each step of a session shows. Its timing is in core/session.js, what it does in app/session.js.
import { LESSONS } from "../../data/guide/index.js";
import { CHAPTERS, chapterNow } from "../core/progress.js";
import { lessonToUse } from "../core/reading.js";
import { romajiOf } from "../core/words.js";
import { button, outsideLink, progressBar } from "./components.js";
import { esc, num } from "./html.js";
import { reader } from "./reader.js";

function ankiStep({ state, ui }) {
  const { status, due } = ui.anki;
  const reviewed = ui.anki.reviewed ?? 0;
  const goal = state.settings.targets[state.current.length];
  if (status !== "ok") {
    return `<p>About <strong>${goal} reviews</strong>.</p>
      <div class="row">${button("done", "Done")}
      ${button("retry-anki", "Connect Anki", "ghost")}</div>`;
  }
  const pct = Math.min(100, Math.round((reviewed / goal) * 100));
  const reached = reviewed >= goal;
  return `
    ${progressBar(pct, reached ? "full" : "")}
    <p class="count"><strong>${reviewed}</strong> / ${goal}${due ? `<span class="muted"> · ${num(due.review + due.learn)} due</span>` : ""}
      ${reached ? `<span class="tag ok">Goal reached</span>` : ""}</p>
    <p class="hint">3-second rule: blank after 3 seconds → <em>Again</em>.</p>
    <div class="row">
      <button class="btn ${reached ? "ghost" : "primary"}" data-action="open-anki" ${state.settings.deck ? "" : "disabled"}>Open in Anki</button>
      <button class="btn ${reached ? "primary" : "ghost"}" data-action="done">Next</button>
    </div>`;
}

function grammarStep(store) {
  const { state } = store;
  if (state.current.check) return checkCard(state.current.check);
  if (state.grammarIndex < LESSONS.length) return reader(store);
  return `<p>You've read the whole guide. Reread a lesson that still feels shaky.</p>
    <div class="row">${button("done", "Done")}
    <button class="btn ghost" data-action="nav" data-to="guide">Pick a lesson</button></div>`;
}

function checkCard({ lesson, questions, at, shown }) {
  const [ja, en] = questions[at];
  return `
    <section class="quiz">
      <p class="lesson"><span class="muted">Check · ${at + 1} of ${questions.length}</span><strong>${esc(LESSONS[lesson].title)}</strong></p>
      <p class="ask">${esc(en)}</p>
      ${
        shown
          ? `<p class="answer jp">${ja}</p>
             <div class="row">${button("got-it", "Got it")}${button("not-yet", "Not yet", "ghost")}</div>`
          : `<p class="hint">Say it in Japanese. Close counts.</p>
             <div class="row">${button("reveal", "Show answer")}</div>`
      }
    </section>`;
}

function kanaStep({ state }) {
  return `
    <p class="hint">Hiragana and katakana until they're quick again.</p>
    <div class="row">
      ${outsideLink(state.settings.kanaUrl, "Open kana drill ↗", "btn ghost")}
      ${button("done", "Done")}
    </div>`;
}

function speakStep({ state, ui }) {
  const list = ui.anki.words;
  const lesson = lessonToUse(state, LESSONS);
  const ready = Array.isArray(list) && list.length > 0;
  let words = "";
  if (list === "loading") words = `<p class="muted">…</p>`;
  else if (ready)
    words = `<ul class="words">${list
      .map(
        (w) => `<li><span class="jp">${esc(w.word)}</span>${w.reading ? `<small class="jp">${esc(w.reading)}</small>` : ""}${romajiOf(w, state.settings) ? `<small class="romaji">${esc(romajiOf(w, state.settings))}</small>` : ""}<small>${esc(w.meaning)}</small></li>`,
      )
      .join("")}</ul>`;
  return `
    ${words}
    <p class="hint">${ready || list === "loading" ? "Say a new sentence with each word." : "Pick 3 words from today's cards and say a new sentence with each."}</p>
    ${lesson ? `<p class="hint">Try to use: <em>${esc(lesson.title)}</em></p>` : ""}
    <div class="row">
      ${button("done", "Done")}
      ${ready ? button("more-words", "Other words", "ghost") : list === "loading" ? "" : button("more-words", "Get words from Anki", "ghost")}
    </div>`;
}

function immerseStep({ state }) {
  const { text, links } = CHAPTERS[chapterNow(state, LESSONS)].enjoy;
  return `
    <p class="enjoy">${esc(text)}</p>
    <div class="row">
      ${button("done", "Done")}
      ${links.map(([name, url]) => outsideLink(url, `${esc(name)} ↗`, "btn ghost")).join("")}
    </div>`;
}

export const STEP_BODIES = { anki: ankiStep, grammar: grammarStep, kana: kanaStep, speak: speakStep, immerse: immerseStep };
