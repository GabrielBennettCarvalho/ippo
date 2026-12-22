// Today's plan: a short list ippo picks for the day, so there's always a next thing to do.
// Whatever you do counts, on the list or not. Once the list is finished it keeps suggesting one more thing.
// A run is the day's list with its clock: { date, items, did, elapsed, runningSince, … }.
import { withoutOldCheck } from "./check.js";
import { newMilestones } from "./milestones.js";
import { cleared, lessonsToCheck, levelFor, totalExp } from "./progress.js";
import { elapsed, startClock, stopClock, tell } from "./session.js";

const CARDS = 10; // reviews asked for at a time
const WORTH = 10; // minutes: how long "something else" has to take, and the least a stamp counts for
const IDLE = 5 * 60_000; // ms without a sign of you before the clock stops

/* ---------- picking what to do ---------- */

// The order of the day. Each makes an item, or null when there's nothing of its kind.
// anki: { reviewed, left } today, or null when Anki can't be asked.
const KINDS = {
  anki(run, state, lessons, anki, isExtra) {
    const before = run.items.findLast((i) => i.id === "anki")?.goal ?? 0;
    if (!anki) return before ? null : { id: "anki", goal: CARDS };
    const from = isExtra ? Math.max(before, anki.reviewed) : 0;
    const goal = Math.min(from + CARDS, anki.reviewed + anki.left);
    return goal > from ? { id: "anki", goal } : null;
  },
  grammar(run, state, lessons) {
    if (state.settings.kanaMode) return { id: "kana" };
    const asked = run.items.filter((i) => i.id === "check").map((i) => i.lesson);
    const lesson = lessonsToCheck(state, lessons, run.date).find((i) => !asked.includes(i));
    if (lesson !== undefined) return { id: "check", lesson };
    return state.grammarIndex < lessons.length ? { id: "read" } : null;
  },
  speak: () => ({ id: "speak" }),
};
const ORDER = Object.keys(KINDS);
const kindOf = (item) => (item.id in KINDS ? item.id : "grammar");

const pick = (kind, ...about) => {
  const item = KINDS[kind](...about);
  return item && { ...item, done: false };
};

/** One more thing, of the kind it's been longest since. */
function another(run, state, lessons, anki) {
  const last = (kind) => run.items.findLastIndex((i) => kindOf(i) === kind);
  for (const kind of [...ORDER].sort((a, b) => last(a) - last(b))) {
    const item = pick(kind, run, state, lessons, anki, true);
    if (item) return { ...item, extra: true };
  }
}

/** The day's list. Empty when a session already earned the stamp: then everything is extra. */
export function newRun(state, lessons, date, anki) {
  const run = {
    date,
    items: [],
    did: false, // anything worth a stamp
    elapsed: 0,
    runningSince: null,
    lastActive: 0,
    session: null, // where the stamp is in the day's sessions
    told: 0, // EXP the finish screen has already shown
    check: null,
    learned: [],
  };
  if (!state.days[date]?.sessions.length) run.items = ORDER.map((kind) => pick(kind, run, state, lessons, anki)).filter(Boolean);
  return run;
}

/** The run of a day, if it was begun. */
export const runOf = (state, date) => (state.today?.date === date ? state.today : null);

/** A saved run as it should continue today, or null. */
export function restoreRun(run, today) {
  if (!run || run.date !== today) return null;
  // A clock left running when the tab closed only counts up to the last time it ticked.
  stopClock(run, Math.max(run.runningSince, run.lastTick ?? run.runningSince));
  return withoutOldCheck(run);
}

/* ---------- its clock ---------- */

/** Stops the clock when there has been no sign of you for a while. */
export function rest(run, now) {
  if (now - run.lastActive > IDLE) stopClock(run, run.lastActive + IDLE);
}

/** You're there, but not studying. */
export function leave(run, now) {
  rest(run, now);
  stopClock(run, now);
}

/** A sign of you. Rests first: after the computer slept, this comes before anything noticed you were gone. */
export function wake(run, now) {
  rest(run, now);
  run.lastActive = now;
  startClock(run, now);
}

/* ---------- going through it ---------- */

export const activeItem = (run) => run.items.find((i) => !i.done);
export const minimumOf = (run) => run.items.filter((i) => !i.extra);
export const hasOpen = (run, id) => run.items.some((i) => i.id === id && !i.done);

/** Something was done: ticks it off, whether or not it was next in line. about: what to remember of it. */
export function tickOff(run, id, about = {}) {
  run.did = true;
  const open = run.items.filter((i) => !i.done);
  const item =
    open.find((i) => i.id === id && (id !== "check" || i.lesson === about.lesson)) ??
    (id === "check" && open.find((i) => i.id === "read")); // a test passed is the day's grammar too
  if (item) Object.assign(item, about, { id, done: true });
}

/** Takes a lesson's test off the list, with other grammar in its place. */
export function dropCheck(run, lesson, state, lessons, anki) {
  if (run.check?.lesson === lesson) run.check = null;
  const at = run.items.findIndex((i) => i.id === "check" && i.lesson === lesson && !i.done);
  if (at < 0) return;
  const [{ extra }] = run.items.splice(at, 1);
  const instead = pick("grammar", run, state, lessons, anki);
  if (instead) run.items.splice(at, 0, extra ? { ...instead, extra } : instead);
}

/** Something else instead of the extra thing suggested. */
export function swapExtra(run, state, lessons, anki) {
  const item = activeItem(run);
  if (!item?.extra) return;
  const instead = another(run, state, lessons, anki);
  run.items[run.items.indexOf(item)] = instead;
}

/** The list done, or a while spent on anything that counts. */
export function isEarned(run, now) {
  const minimum = minimumOf(run);
  return (minimum.length > 0 && minimum.every((i) => i.done)) || (run.did && elapsed(run, now) >= WORTH * 60);
}

/**
 * Puts the stamp on the day the moment it's earned, and keeps its minutes up to date after that.
 * A short day counts for 10 minutes, unless a session already stamped it.
 */
export function stampRun(state, run, now) {
  const { sessions } = state.days[run.date] ?? { sessions: [] };
  const timed = Math.round(elapsed(run, now) / 60);
  const isFirst = run.session === null ? !sessions.length : run.session === 0;
  const minutes = isFirst ? Math.max(WORTH, timed) : timed;
  if (run.session === null) {
    if (!isEarned(run, now) || !minutes) return;
    const day = (state.days[run.date] ||= { sessions: [], notes: [] });
    run.session = day.sessions.push({}) - 1;
  }
  Object.assign(state.days[run.date].sessions[run.session], { length: minutes, timed, exp: minutes });
}

/** Ticks off what Anki saw and adds the next thing when the list runs out. */
export function fillRun(state, run, lessons, anki) {
  const cards = run.items.find((i) => i.id === "anki" && !i.done);
  if (cards && anki && (anki.reviewed >= cards.goal || (anki.reviewed > 0 && anki.left === 0))) tickOff(run, "anki");
  if (!activeItem(run)) run.items.push(another(run, state, lessons, anki));
}

/** The same, and stamps the day if that earned it. */
export function settleRun(state, run, lessons, anki, now) {
  fillRun(state, run, lessons, anki);
  stampRun(state, run, now);
}

/** For the finish screen, when there's something to celebrate: the day's stamp, or a new level, chapter or milestone after it. */
export function newsOf(state, run, lessons) {
  const exp = run.session === null ? 0 : state.days[run.date].sessions[run.session].exp - run.told;
  if (exp <= 0) return null;
  const total = totalExp(state.days);
  const isUp = levelFor(total).level > levelFor(total - exp).level || cleared(state, lessons) > state.chapter || newMilestones(state, lessons).length > 0;
  if ((run.told || run.session > 0) && !isUp) return null; // the day's stamp was shown already, here or by a session
  const told = tell(state, lessons, { exp, learned: run.learned, firstToday: run.told === 0 && run.session === 0 });
  run.told += exp;
  run.learned = [];
  return told;
}
