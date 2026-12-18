// Clicks, typing and other input, passed on to app/.
import { LENGTHS } from "../core/session.js";
import { themeOf } from "./theme.js";

const WIDE = matchMedia("(min-width: 981px)"); // the lesson list has its own column

export function installEvents({ store, session, grammar, anki, words, settings, navigation, renderer }) {
  const { state, ui, record } = store;
  record(() => (ui.lessonsOpen = WIDE.matches));

  // data-action → what a click on it does
  const actions = {
    nav: (el) => navigation.go(el.dataset.to),
    theme: () => settings.change({ theme: themeOf(state.settings) === "dark" ? "light" : "dark" }),

    start(el) {
      if (state.current && !confirm("Replace your unfinished session with a new one?")) return;
      session.start(Number(el.dataset.length));
    },
    resume: () => navigation.go("session"),
    discard: () => confirm("Discard your unfinished session?") && session.drop(),
    quit() {
      if (!confirm("Stop this session? It won't be stamped.")) return;
      session.drop();
      navigation.go("home");
    },
    done: () => session.finishStep("done"),
    skip: () => session.finishStep("skipped"),
    pause: () => session.togglePause(),

    "open-anki": () => anki.openReviews(),
    "retry-anki": () => anki.refresh({ connect: true }),
    "more-words": () => anki.loadWords(),

    "read-next": () => grammar.turnPage(1),
    "read-back": () => grammar.turnPage(-1),
    "read-stop": () => grammar.stopReading(),
    "read-retry": () => grammar.retry(),
    "open-part": (el) => grammar.openPart(Number(el.dataset.i)),
    "open-lesson"(el) {
      if (!WIDE.matches) record(() => (ui.lessonsOpen = false));
      grammar.openLesson(Number(el.dataset.i));
    },
    reveal: () => grammar.reveal(),
    "got-it": () => grammar.answer(true),
    "not-yet": () => grammar.answer(false),

    keep: (el) => words.toggle(ui.results[Number(el.dataset.i)]),
    forget: (el) => words.toggle({ word: el.dataset.word, reading: el.dataset.reading }),
  };

  // a field's name → what changing it does
  const fields = {
    deck: (el) => anki.chooseDeck(el.value),
    kanaMode: (el) => settings.change({ kanaMode: el.checked }),
    romaji: (el) => settings.change({ romaji: el.checked }),
    theme: (el) => settings.change({ theme: el.value }),
    kanaUrl: (el) => settings.setKanaUrl(el.value),
    grammarIndex: (el) => settings.setLesson(Number(el.value)),
    ...Object.fromEntries(LENGTHS.map((length) => [`target-${length}`, (el) => settings.setTarget(length, Number(el.value))])),
  };

  document.addEventListener("click", (e) => {
    const el = e.target.closest("[data-action]");
    if (!el) return;
    e.preventDefault();
    actions[el.dataset.action]?.(el);
  });

  document.addEventListener("change", (e) => fields[e.target.name]?.(e.target));

  document.addEventListener("input", (e) => {
    if (e.target.id !== "search") return;
    words.search(e.target.value);
    renderer.drawResults();
  });

  // Opening and closing the lesson list. "toggle" doesn't bubble, so catch it on the way down.
  // No redraw: a new list would fire the event again.
  document.addEventListener(
    "toggle",
    ({ target }) => {
      const { section } = target.dataset ?? {};
      if (target.matches?.(".lessons")) record(() => (ui.lessonsOpen = target.open));
      else if (section && target.open) record(() => (ui.section = section));
      else if (section && section === ui.section) record(() => (ui.section = ""));
    },
    true,
  );
}
