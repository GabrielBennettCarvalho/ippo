// The stops between chapters, which one comes next, and about when you'll get there.
import { CHAPTERS, chapterNow, episodes, goalsOf, standing, statusOf } from "./progress.js";

const words = (need) => ({ kind: "words", need, name: `${need.toLocaleString("en-US")} words you know well` });
const days = (need) => ({ kind: "days", need, name: `${need} days studied` });
/** can: what the guide's first `need` lessons teach you to say. */
const lessons = (need, can) => ({ kind: "lessons", need, name: can });

/** Per chapter, in the order you're likely to reach them. */
export const MILESTONES = [
  [words(50), lessons(3, "Read hiragana and katakana")],
  [
    lessons(6, "Say what something is, isn't or was"),
    days(7),
    lessons(7, "Describe things"),
    words(250),
    lessons(10, "Say what you do, don't do and did"),
    lessons(13, "Put longer sentences together"),
  ],
  [
    lessons(16, "Speak politely, with です and ます"),
    lessons(18, "Ask questions"),
    days(30),
    words(750),
    lessons(21, "Say what you can do"),
    lessons(25, "Say what you want, and what if"),
    lessons(30, "Ask for favors"),
  ],
  [lessons(38, "Say how sure you are"), days(75), words(1250), lessons(40, "Pass on what you heard")],
  [days(150)],
].map((list) => list.map((m) => ({ ...m, id: `${m.kind}-${m.need}` })));

function reachedOf(state, all, { kind, need }) {
  if (kind === "words") return state.known;
  if (kind === "days") return episodes(state.days);
  return all.slice(0, need).filter((_, i) => statusOf(state, all, i) === "learned").length;
}

/** A chapter's milestones with how far along each one is. all: the lesson list. */
export const milestonesOf = (chapter, state, all) =>
  MILESTONES[chapter].map((m) => {
    const now = Math.min(reachedOf(state, all, m), m.need);
    return { ...m, now, done: now >= m.need };
  });

/* ---------- pace ---------- */

const WINDOW = 28; // days looked back on
const ENOUGH = 7; // days before a pace means anything

const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** Words, lessons and days a day, over the last weeks. A kind is missing while there's too little to go by. */
export function paceOf(state, today) {
  const recent = (date) => daysFrom(date, today) < WINDOW;
  const pace = {};
  const counted = Object.keys(state.knownOn).filter(recent).sort()[0];
  const apart = counted ? daysFrom(counted, today) : 0;
  if (apart >= ENOUGH) pace.words = (state.known - state.knownOn[counted]) / apart;

  const studied = Object.keys(state.days).filter((d) => state.days[d].sessions?.length).sort();
  const span = studied.length ? Math.min(WINDOW, daysFrom(studied[0], today) + 1) : 0;
  if (span >= ENOUGH) {
    pace.days = studied.filter(recent).length / span;
    pace.lessons = Object.values(state.checks).filter((passed) => passed.length > 1 && recent(passed[1])).length / span;
  }
  return pace;
}

/** The kinds of goals still open that haven't moved lately, so there's no saying when. */
export const standingStill = (goals, pace) => goals.filter((g) => g.now < g.need && !(pace[g.kind] > 0)).map((g) => g.kind);

/** Days until all of these are met, or null when that can't be said. goals: [{ kind, now, need }]. */
export function timeLeft(goals, pace) {
  const each = goals.filter((g) => g.now < g.need).map((g) => (pace[g.kind] > 0 ? (g.need - g.now) / pace[g.kind] : Infinity));
  const longest = Math.max(0, ...each);
  return Number.isFinite(longest) ? Math.ceil(longest) : null;
}

/**
 * The milestone you're closest to: { name, goals, left }. left: days, or null.
 * With none left in this chapter it's the end of the chapter. Null at the end of the road.
 */
export function nextMilestone(state, all, today) {
  const chapter = chapterNow(state, all);
  const pace = paceOf(state, today);
  const open = MILESTONES.slice(0, chapter + 1).flatMap((_, i) => milestonesOf(i, state, all).filter((m) => !m.done));
  if (open.length) {
    const nearest = open.reduce((a, b) => (b.now / b.need > a.now / a.need ? b : a));
    return { name: nearest.name, goals: [nearest], left: timeLeft([nearest], pace) };
  }
  const goals = goalsOf(chapter, standing(state, all)).filter((g) => !g.done);
  return goals.length ? { name: `${CHAPTERS[chapter].name}, the whole chapter`, goals, left: timeLeft(goals, pace) } : null;
}

/** Milestones reached but not celebrated yet. state.reached is null in a save from before there were any. */
export const newMilestones = (state, all) =>
  state.reached === null ? [] : MILESTONES.flatMap((_, i) => milestonesOf(i, state, all)).filter((m) => m.done && !state.reached.includes(m.id));

/** Makes a change whose milestones aren't news, like saying you know hiragana already. */
export function withoutCelebrating(state, all, change) {
  const before = newMilestones(state, all).map((m) => m.id);
  change();
  const more = newMilestones(state, all).map((m) => m.id).filter((id) => !before.includes(id));
  if (more.length) state.reached.push(...more);
}

/** Remembers every milestone reached so far. */
export function rememberMilestones(state, all) {
  const done = MILESTONES.flatMap((_, i) => milestonesOf(i, state, all)).filter((m) => m.done).map((m) => m.id);
  state.reached = [...new Set([...(state.reached ?? []), ...done])];
}
