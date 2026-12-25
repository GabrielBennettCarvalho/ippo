// Draws the state on the page.
import { activeStep, elapsed, isOver } from "../domain/session.js";
import { backArrow } from "./back.js";
import { header } from "./header.js";
import { clock } from "./html.js";
import { hideLookup } from "./lookup.js";
import { applyTheme } from "./theme.js";
import { runText } from "./today.js";
import { checkView } from "./views/check.js";
import { doneView } from "./views/done.js";
import { guideView } from "./views/guide.js";
import { homeView } from "./views/home.js";
import { missedView } from "./views/missed.js";
import { roadmapView } from "./views/roadmap.js";
import { sessionView } from "./views/session.js";
import { speakView } from "./views/speak.js";
import { settingsView } from "./views/settings.js";
import { testsView } from "./views/tests.js";
import { resultsList, wordsView } from "./views/words.js";

const VIEWS = {
  home: homeView,
  session: sessionView,
  check: checkView,
  speak: speakView,
  tests: testsView,
  missed: missedView,
  done: doneView,
  roadmap: roadmapView,
  guide: guideView,
  words: wordsView,
  settings: settingsView,
};

export function createRenderer(store, root) {
  const { state, ui } = store;
  let drawn = null; // the view on screen
  const leftAt = {}; // view → how far down you were when you left it
  let composing = false; // a word half typed in Japanese, which a redraw would cut short
  let waiting = false;

  document.addEventListener("compositionstart", () => (composing = true));
  document.addEventListener("compositionend", () => {
    composing = false;
    if (waiting) setTimeout(draw); // after the word has gone into the box
  });

  /** Back up to what's new. Never down, which reads as the page jumping, unless you go back to where you were. */
  function scrollBack(target) {
    if (target === "back") return window.scrollTo({ top: leftAt[ui.view] ?? 0 });
    const el = target === "top" || ui.view === "guide" ? null : document.querySelector(`.${target}`);
    const top = el ? Math.max(0, scrollY + el.getBoundingClientRect().top - 24) : 0;
    window.scrollTo({ top: Math.min(scrollY, top) });
  }

  function draw() {
    waiting = composing;
    if (waiting) return;
    applyTheme(state.settings);
    if (ui.view !== drawn) {
      hideLookup();
      leftAt[drawn] = scrollY;
    }
    drawn = ui.view;

    const active = document.activeElement;
    const focused = active?.id ? `#${active.id}` : active?.name ? `[name="${active.name}"]` : "";
    const caret = focused && active.type === "text" ? active.selectionStart : null;
    const listAt = document.querySelector(".lessons > div")?.scrollTop;

    root.innerHTML = header(store) + `<main class="view view-${ui.view}">${backArrow(store)}${VIEWS[ui.view](store)}</main>`;

    const list = document.querySelector(".lessons > div");
    if (list) {
      // Keep the lesson list where it was; on arrival, show the lesson you're on.
      const current = list.querySelector("[aria-current]");
      list.scrollTop = listAt ?? current.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 2;
    }
    const again = focused && document.querySelector(focused);
    if (again) {
      again.focus();
      if (caret !== null) again.setSelectionRange(caret, caret);
    }
    if (ui.scroll) scrollBack(ui.scroll);
    ui.scroll = null;
  }

  /** The ticking clocks, without redrawing the whole page. */
  function drawClock() {
    const run = document.querySelector("[data-run]");
    if (run && state.today) run.textContent = runText(state.today);
    const step = activeStep(state.current);
    const el = document.querySelector("[data-timer]");
    if (!step || !el) return;
    el.textContent = clock(elapsed(step, Date.now()));
    if (isOver(step, Date.now()) && !el.closest(".timer").classList.contains("over")) draw();
  }

  const drawResults = () => (document.getElementById("results").innerHTML = resultsList(store));

  return { draw, drawClock, drawResults };
}
