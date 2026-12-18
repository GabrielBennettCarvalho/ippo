import { textButton } from "../components.js";
import { quiz } from "../quiz.js";
import { homeView } from "./home.js";

/** The questions about one lesson, from today's list. */
export function checkView(store) {
  const { today } = store.state;
  if (!today) return homeView(store);
  const { check } = today;
  if (!check) return `<p class="muted">…</p>`;
  if (check.failed)
    return `<p>The questions didn't load. Is ippo still running?</p>
      <div class="row"><button class="btn ghost" data-action="ask" data-i="${check.lesson}">Try again</button>${textButton("to-list", "Back to the list")}</div>`;
  return quiz(store.state, check);
}
