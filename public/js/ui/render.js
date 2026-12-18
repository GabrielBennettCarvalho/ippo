// Draws the state on the page.
import { activeStep, elapsed, isOver } from "../core/session.js";
import { header } from "./header.js";
import { clock } from "./html.js";
import { hideLookup } from "./lookup.js";
import { applyTheme } from "./theme.js";
import { doneView } from "./views/done.js";
import { guideView } from "./views/guide.js";
import { homeView } from "./views/home.js";
import { roadmapView } from "./views/roadmap.js";
import { sessionView } from "./views/session.js";
import { settingsView } from "./views/settings.js";
import { resultsList, wordsView } from "./views/words.js";

const VIEWS = {
  home: homeView,
  session: sessionView,
  done: doneView,
  roadmap: roadmapView,
  guide: guideView,
  words: wordsView,
  settings: settingsView,
};

export function createRenderer(store, root) {
  const { state, ui } = store;
  let drawn = null; // the view on screen

  /** Back up to what's new. Never down: that reads as the page jumping. */
  function scrollBack(target) {
    const el = target === "top" || ui.view === "guide" ? null : document.querySelector(`.${target}`);
    const top = el ? Math.max(0, scrollY + el.getBoundingClientRect().top - 24) : 0;
    window.scrollTo({ top: Math.min(scrollY, top) });
  }

  function draw() {
    applyTheme(state.settings);
    if (ui.view !== drawn) hideLookup();
    drawn = ui.view;

    const active = document.activeElement;
    const focused = active?.id ? `#${active.id}` : active?.name ? `[name="${active.name}"]` : "";
    const caret = focused && active.type === "text" ? active.selectionStart : null;
    const listAt = document.querySelector(".lessons > div")?.scrollTop;

    root.innerHTML = header(store) + `<main class="view view-${ui.view}">${VIEWS[ui.view](store)}</main>`;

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

  /** The ticking clock, without redrawing the whole page. */
  function drawClock() {
    const step = activeStep(state.current);
    const el = document.querySelector("[data-timer]");
    if (!step || !el) return;
    el.textContent = clock(elapsed(step, Date.now()));
    if (isOver(step, Date.now()) && !el.closest(".timer").classList.contains("over")) draw();
  }

  const drawResults = () => (document.getElementById("results").innerHTML = resultsList(store));

  return { draw, drawClock, drawResults };
}
