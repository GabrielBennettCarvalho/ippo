// What each step of a session shows. Its timing is in domain/session.js, what it does in app/session.js.
import { LESSONS } from "../../data/guide/index.js";
import { extraCards } from "../domain/session.js";
import { button, outsideLink, plusCards, progressBar } from "./components.js";
import { esc, num } from "./html.js";
import { quiz } from "./quiz.js";
import { reader } from "./reader.js";
import { speakCard } from "./speaking.js";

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
  const extra = extraCards(state, state.current, reviewed);
  return `
    ${progressBar(pct, reached ? "full" : "")}
    <p class="count"><strong>${reviewed}</strong> / ${goal}${due ? `<span class="muted"> · ${num(due.review + due.learn)} due</span>` : ""}
      ${extra ? plusCards(extra) : reached ? `<span class="tag ok">Goal reached</span>` : ""}</p>
    <p class="hint">3-second rule: blank after 3 seconds → <em>Again</em>.</p>
    <div class="row">
      <button class="btn ${reached ? "ghost" : "primary"}" data-action="open-anki" ${state.settings.deck ? "" : "disabled"}>Open in Anki</button>
      <button class="btn ${reached ? "primary" : "ghost"}" data-action="done">Next</button>
    </div>`;
}

function grammarStep(store) {
  const { state } = store;
  if (state.current.check) return quiz(state, state.current.check);
  if (state.grammarIndex < LESSONS.length) return reader(store);
  return `<p>You've read the whole guide. Reread a lesson that still feels shaky.</p>
    <div class="row">${button("done", "Done")}
    <button class="btn ghost" data-action="nav" data-to="guide">Pick a lesson</button></div>`;
}

function kanaStep({ state }) {
  return `
    <p class="hint">Hiragana and katakana until they're quick again.</p>
    <div class="row">
      ${outsideLink(state.settings.kanaUrl, "Open kana drill ↗", "btn ghost")}
      ${button("done", "Done")}
    </div>`;
}

export const STEP_BODIES = { anki: ankiStep, grammar: grammarStep, kana: kanaStep, speak: speakCard };
