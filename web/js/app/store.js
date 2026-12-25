// The app's state, and the only way to change it.
import { setAside, withoutOldCheck } from "../domain/check.js";
import { dateKey, restoreSession } from "../domain/session.js";
import { restoreRun } from "../domain/today.js";

export const DEFAULTS = {
  settings: {
    deck: "",
    targets: { 10: 30, 30: 60, 60: 100 }, // reviews that make up "today's part"
    kanaMode: false,
    romaji: true,
    theme: "system", // system | light | dark
    kanaUrl: "https://realkana.com/",
  },
  grammarIndex: 0, // lessons finished, so also the lesson you're on
  grammarPart: 0, // bookmark inside that lesson
  checks: {}, // lesson number → the days its questions went well
  missed: {}, // lesson number → { on, asks, questions }: the day its last test went wrong, and what you missed; older saves have no questions
  halfway: {}, // lesson number → its test, left before the end
  already: [], // lessons you said you know: hiragana and katakana
  known: 0, // cards you know well in the deck, as of the last time Anki was open
  knownOn: {}, // "2026-12-18": how many that were, to see your pace
  chapter: 0, // roadmap chapters cleared so far; never goes back down
  reached: [], // milestones celebrated; null in a save from before there were any
  lookedUp: false,
  days: {}, // "2026-12-18": { sessions: [{ length, timed, exp, cards }], notes: [] }; cards: reviews that day so far, if Anki could say
  current: null, // the session in progress
  today: null, // today's list and its clock, once you've done something (see domain/today.js)
};

/** A saved state, however old, with everything the app expects. */
function complete(saved, today) {
  const defaults = structuredClone(DEFAULTS);
  const state = {
    ...defaults,
    ...saved,
    settings: {
      ...defaults.settings,
      ...saved.settings,
      targets: { ...defaults.settings.targets, ...saved.settings?.targets },
    },
    reached: saved.reached ?? (Object.keys(saved.days ?? {}).length ? null : []),
    current: restoreSession(saved.current, today),
    today: restoreRun(saved.today, today),
  };
  // Yesterday's list and session are gone, but not a test you were in the middle of.
  for (const day of ["today", "current"]) if (!state[day]) setAside(state, withoutOldCheck(saved[day])?.check);
  return state;
}

/**
 * storage: { read(), write(state) }. now: () => Date.
 * `state` is saved, `ui` lasts until the page closes. Both stay the same objects throughout.
 */
export function createStore(storage, now) {
  /** Today, as it's saved: "2026-12-18". */
  const date = () => dateKey(now());
  const read = () => complete(storage.read(), date());
  const state = read();
  const ui = {
    view: state.current ? "session" : "home",
    trail: [], // the screens behind this one, for the back arrow
    scroll: null, // what the next drawing should scroll back up to: "top", "reader" or "quiz", or "back" for where you left that screen
    anki: { status: "checking", decks: [], due: null, reviewed: null },
    speaking: null, // the sentences being said: { cards, at, shown }; cards is null while they load, or { done }
    lessons: {}, // lesson number → its text, or "failed"
    guide: null, // the place you're reading at outside a session
    lessonsOpen: true,
    section: null, // the lesson list's open section; null follows the lesson on screen
    missed: null, // the lesson whose missed questions are on screen
    query: "",
    results: [], // null while the dictionary is loading
    last: null, // what the finish screen tells about the last session
  };

  const subscribers = [];
  let waiting = false;
  function notify() {
    if (waiting) return;
    waiting = true;
    queueMicrotask(() => {
      waiting = false;
      for (const subscriber of subscribers) subscriber();
    });
  }

  /** Changes and saves without telling anyone. See CLAUDE.md for when. */
  function record(change) {
    change();
    storage.write(state);
  }

  return {
    state,
    ui,
    now,
    date,
    record,
    update(change) {
      record(change);
      notify();
    },
    subscribe: (subscriber) => subscribers.push(subscriber),
    /** Puts another save in this one's place, for good. */
    replace(saved) {
      record(() => Object.assign(state, complete(saved, date())));
      notify();
    },
    /** Takes over what another tab saved, or this one would overwrite it. */
    reload() {
      Object.assign(state, read());
      notify();
    },
  };
}
