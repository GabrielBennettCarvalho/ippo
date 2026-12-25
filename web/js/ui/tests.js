// A test in a list: how it stands and the button to take it.
import { LESSONS } from "../../data/guide/index.js";
import { halfwayLessons } from "../domain/check.js";
import { lessonsToCheck, statusOf, testsAhead } from "../domain/progress.js";
import { esc } from "./html.js";

// △ is how a half-right answer is marked in Japan.
export const MARKS = { learned: ["済", "learned"], passed: ["✓", "test passed once"], read: ["△", "read, test still to pass"], new: ["", ""] };

export const statusMark = (status) => {
  const [mark, name] = MARKS[status];
  return `<span class="mark" ${name ? `title="${name}" role="img" aria-label="${name}"` : ""}>${mark}</span>`;
};

export function testButton(state, i, look = "ghost sm") {
  const label = halfwayLessons(state).includes(i) ? "Continue" : "Take test";
  return `<button class="btn ${look}" data-action="ask" data-i="${i}" aria-label="${label}: ${esc(LESSONS[i].title)}">${label}</button>`;
}

export const testRow = (state, i, more = "") => row(state, i, `${more}${testButton(state, i)}`);

function row(state, i, aside) {
  const status = statusOf(state, LESSONS, i);
  return `<li class="${status}">${statusMark(status)}<span class="name">${esc(LESSONS[i].title)}</span>${aside}</li>`;
}

const SHOWN = 3;

/** On the main page: tests left halfway, the ones due today, and then what comes next. */
export function openTests({ state }, date) {
  const open = [...new Set([...halfwayLessons(state), ...lessonsToCheck(state, LESSONS, date)])];
  const ahead = testsAhead(state, LESSONS, date).filter(({ lesson }) => !open.includes(lesson));
  const rows = [
    ...open.map((i) => testRow(state, i)),
    ...ahead.map(({ lesson, days }) => row(state, lesson, `<span class="when">${days === 1 ? "tomorrow" : `in ${days} days`}</span>`)),
  ].slice(0, SHOWN);
  return `
    <section class="open-tests">
      <header><h2>Tests</h2><button class="link" data-action="nav" data-to="tests">All tests</button></header>
      ${rows.length ? `<ul class="tests">${rows.join("")}</ul>` : `<p class="muted">The first one comes after a lesson.</p>`}
      ${open.length > SHOWN ? `<p class="muted">and ${open.length - SHOWN} more today</p>` : ""}
    </section>`;
}
