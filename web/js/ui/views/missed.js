import { LESSONS } from "../../../data/guide/index.js";
import { esc } from "../html.js";
import { missedList } from "../quiz.js";
import { testButton } from "../tests.js";
import { testsView } from "./tests.js";

/** What went wrong in a lesson's last test, until you pass it. */
export function missedView(store) {
  const { state, ui } = store;
  const questions = state.missed[ui.missed]?.questions;
  if (!questions) return testsView(store); // passed meanwhile in another tab
  return `
    <section class="quiz">
      <p class="lesson"><span class="muted">Last test</span><strong>${esc(LESSONS[ui.missed].title)}</strong></p>
      ${missedList(questions)}
      <div class="row">${testButton(state, ui.missed, "primary")}</div>
    </section>`;
}
