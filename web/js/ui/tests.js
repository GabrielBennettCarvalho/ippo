// A test in a list: how it stands and the button to take it.
import { LESSONS } from "../../data/guide/index.js";
import { halfwayLessons } from "../domain/check.js";
import { lessonsToCheck, statusOf } from "../domain/progress.js";
import { esc } from "./html.js";

// △ is how a half-right answer is marked in Japan.
export const MARKS = { learned: ["済", "learned"], passed: ["✓", "test passed once"], read: ["△", "read, test still to pass"], new: ["", ""] };

export const statusMark = (status) => {
  const [mark, name] = MARKS[status];
  return `<span class="mark" ${name ? `title="${name}" role="img" aria-label="${name}"` : ""}>${mark}</span>`;
};

export function testRow(state, i, more = "") {
  const label = halfwayLessons(state).includes(i) ? "Continue" : "Take test";
  const status = statusOf(state, LESSONS, i);
  return `<li class="${status}">${statusMark(status)}<span class="name">${esc(LESSONS[i].title)}</span>${more}
    <button class="btn ghost sm" data-action="ask" data-i="${i}" aria-label="${label}: ${esc(LESSONS[i].title)}">${label}</button></li>`;
}

/** On the main page: tests left halfway and the ones due today. */
export function openTests({ state }, date) {
  const open = [...new Set([...halfwayLessons(state), ...lessonsToCheck(state, LESSONS, date)])];
  return `
    <section class="open-tests">
      <header><h2>Tests</h2><button class="link" data-action="nav" data-to="tests">All tests</button></header>
      ${open.length ? `<ul class="tests">${open.slice(0, 3).map((i) => testRow(state, i)).join("")}</ul>` : `<p class="muted">None open today.</p>`}
      ${open.length > 3 ? `<p class="muted">and ${open.length - 3} more</p>` : ""}
    </section>`;
}
