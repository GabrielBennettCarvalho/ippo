import { LESSONS } from "../../../data/guide/index.js";
import { readingAt } from "../../app/grammar.js";
import { learnedCount, statusOf } from "../../core/progress.js";
import { esc } from "../html.js";
import { reader } from "../reader.js";

// △ is how a half-right answer is marked in Japan.
const MARKS = { learned: ["済", "learned"], passed: ["✓", "test passed once"], read: ["△", "read, test still to pass"], new: ["", ""] };

function lessonList(store) {
  const { state, ui } = store;
  const at = readingAt(store).lesson;
  const open = ui.section ?? LESSONS[at].chapter;
  const sections = [...new Set(LESSONS.map((l) => l.chapter))];
  const item = (l, i) => {
    const status = statusOf(state, LESSONS, i);
    const [mark, name] = MARKS[status];
    return `<li><button class="pick ${status}" ${i === at ? 'aria-current="true"' : ""} data-action="open-lesson" data-i="${i}">
      <span class="mark" ${name ? `title="${name}" role="img" aria-label="${name}"` : ""}>${mark}</span><span>${esc(l.title)}</span></button></li>`;
  };
  return `
    <details class="lessons" ${ui.lessonsOpen ? "open" : ""}>
      <summary>Lessons <span class="muted">${learnedCount(state, LESSONS)} learned of ${LESSONS.length}</span></summary>
      <div>${sections
        .map((name) => {
          const own = LESSONS.flatMap((l, i) => (l.chapter === name ? [i] : []));
          const done = own.filter((i) => statusOf(state, LESSONS, i) === "learned").length;
          return `
            <details name="section" data-section="${esc(name)}" ${name === open ? "open" : ""}>
              <summary>${esc(name)} <span class="muted">${done}/${own.length}</span></summary>
              <ul>${own.map((i) => item(LESSONS[i], i)).join("")}</ul>
            </details>`;
        })
        .join("")}</div>
    </details>`;
}

export const guideView = (store) => `<div class="guide-grid">${lessonList(store)}${reader(store)}</div>`;
