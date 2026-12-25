import { LESSONS } from "../../../data/guide/index.js";
import { hasTest, isLearned, kanaOf } from "../../domain/progress.js";
import { knowsKana } from "../components.js";
import { esc } from "../html.js";
import { gloss } from "../gloss.js";
import { testRow } from "../tests.js";

/** Every test there is, to take whenever you like. */
export function testsView({ state }) {
  const all = LESSONS.map((_, i) => i).filter((i) => hasTest(LESSONS[i]));
  const learned = all.filter((i) => isLearned(state, LESSONS, i)).length;
  const sections = [...new Set(all.map((i) => LESSONS[i].chapter))];
  const seeMissed = (i) => {
    const count = state.missed[i]?.questions?.length;
    return count ? `<button class="link" data-action="see-missed" data-i="${i}" aria-label="See the ${count} you missed: ${esc(LESSONS[i].title)}">${count} missed</button>` : "";
  };
  /** The kana lessons can also be skipped from here. */
  const row = (i) => {
    const script = kanaOf(LESSONS[i]);
    return testRow(state, i, seeMissed(i) + (script && !state.already.includes(i) ? knowsKana(script) : ""));
  };
  return `
    <section class="hello"><h1>Tests <span class="jp h1-jp" ${gloss("しけん", "test, exam")}>試験</span></h1>
      <p class="muted">${learned} of ${all.length} learned. Pass a test on two different days and the lesson counts as learned.</p></section>
    <div class="test-groups">${sections
      .map(
        (name) => `<section><h2>${name}</h2><ul class="tests">${all
          .filter((i) => LESSONS[i].chapter === name)
          .map(row)
          .join("")}</ul></section>`,
      )
      .join("")}</div>`;
}
