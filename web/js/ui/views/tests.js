import { LESSONS } from "../../../data/guide/index.js";
import { hasTest, kanaOf, statusOf } from "../../domain/progress.js";
import { knowsKana } from "../components.js";
import { gloss } from "../gloss.js";
import { testRow } from "../tests.js";

/** Every test there is, to take whenever you like. */
export function testsView({ state }) {
  const all = LESSONS.map((_, i) => i).filter((i) => hasTest(LESSONS[i]));
  const learned = all.filter((i) => statusOf(state, LESSONS, i) === "learned").length;
  const sections = [...new Set(all.map((i) => LESSONS[i].chapter))];
  return `
    <section class="hello"><h1>Tests <span class="jp h1-jp" ${gloss("しけん", "test, exam")}>試験</span></h1>
      <p class="muted">${learned} of ${all.length} learned. Pass a test on two different days and the lesson counts as learned.</p></section>
    <div class="test-groups">${sections
      .map(
        (name) => `<section><h2>${name}</h2><ul class="tests">${all
          .filter((i) => LESSONS[i].chapter === name)
          .map((i) => testRow(state, i, kanaOf(LESSONS[i]) && !state.already.includes(i) ? knowsKana(kanaOf(LESSONS[i])) : ""))
          .join("")}</ul></section>`,
      )
      .join("")}</div>`;
}
