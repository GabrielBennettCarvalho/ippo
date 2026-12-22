// A study session: what it's made of, its clock, and what finishing it earns.
import { withoutOldCheck } from "./check.js";
import { newMilestones, rememberMilestones } from "./milestones.js";
import { cleared, episodes, levelFor, totalExp } from "./progress.js";

export const SAVE_CLOCK_EVERY = 10_000; // ms; how often a running clock is saved, so closing the tab loses little
const CARDS_PER_EXP = 4; // past the goal; about what the recipes ask for in a minute

// Minutes are a guide, not a rule; each one finished is 1 EXP.
export const RECIPES = {
  10: { name: "Busy day", jp: "忙しい日", steps: [["anki", 10]] },
  30: { name: "Normal day", jp: "普通の日", steps: [["anki", 15], ["grammar", 10], ["speak", 5]] },
  60: { name: "Good day", jp: "いい日", steps: [["anki", 25], ["grammar", 25], ["speak", 10]] },
};
export const LENGTHS = Object.keys(RECIPES).map(Number);

export const STEPS = {
  anki: { title: "Anki", jp: "復習" },
  grammar: { title: "Grammar", jp: "文法" },
  kana: { title: "Kana", jp: "かな" },
  speak: { title: "Speak", jp: "話す" },
};

/** The day a moment belongs to, as it's saved: "2026-12-18". */
export function dateKey(date) {
  const two = (n) => String(n).padStart(2, "0");
  return `${date.getFullYear()}-${two(date.getMonth() + 1)}-${two(date.getDate())}`;
}

/** [step, minutes] pairs. Kana mode puts kana drills where grammar would be. */
export const stepsOf = (length, kanaMode) =>
  RECIPES[length].steps.map(([id, minutes]) => [id === "grammar" && kanaMode ? "kana" : id, minutes]);

export const newSession = (length, date, kanaMode) => ({
  date,
  length,
  steps: stepsOf(length, kanaMode).map(([id, minutes]) => ({ id, minutes, status: "todo", elapsed: 0, runningSince: null })),
});

export const activeStep = (session) => session?.steps.find((s) => s.status === "todo");

/* ---------- the clock: elapsed in seconds, now and runningSince in milliseconds ---------- */

export const elapsed = (step, now) => step.elapsed + (step.runningSince ? (now - step.runningSince) / 1000 : 0);
export const isOver = (step, now) => elapsed(step, now) >= step.minutes * 60;

export function startClock(step, now) {
  if (step && !step.runningSince) step.runningSince = now;
}

export function stopClock(step, now) {
  if (!step?.runningSince) return;
  step.elapsed = elapsed(step, now);
  step.runningSince = null;
}

/** A saved session as it should continue today, or null. */
export function restoreSession(session, today) {
  // One left open on an earlier day is dropped, not held against you.
  if (!session || session.date !== today) return null;
  session.steps = session.steps.filter((step) => step.id in STEPS); // a kind of step that no longer exists
  for (const step of session.steps) {
    // Follow the current recipe if its timings changed since the session began.
    const planned = RECIPES[session.length].steps.find(([id]) => id === step.id);
    if (planned) step.minutes = planned[1];
    // A clock left running when the tab closed only counts up to the last time it ticked.
    stopClock(step, Math.max(step.runningSince, session.lastTick ?? step.runningSince));
  }
  return withoutOldCheck(session);
}

/* ---------- cards ---------- */

/** Reviews past the goal. reviewed: today's, so the ones an earlier session that day counted are left out. */
export function extraCards(state, session, reviewed) {
  const counted = (state.days[session.date]?.sessions ?? []).map((s) => s.cards ?? 0);
  return Math.max(0, reviewed - Math.max(state.settings.targets[session.length], ...counted));
}

/* ---------- finishing ---------- */

/** Skipping everything earns no stamp. */
export const deservesStamp = (session) => session.steps.some((s) => s.status === "done");

/** Closes the session in `state` and stamps its day. Returns what the finish screen tells about it. */
export function stampSession(state, lessons) {
  const session = state.current;
  const day = (state.days[session.date] ||= { sessions: [], notes: [] });
  const timed = Math.round(session.steps.reduce((sum, s) => sum + s.elapsed, 0) / 60);
  const { cards, extra = 0 } = session.steps.find((s) => s.cards) ?? {};
  const exp = session.steps.reduce((sum, s) => sum + (s.status === "done" ? s.minutes : 0), 0) + Math.round(extra / CARDS_PER_EXP);
  day.sessions.push({ length: session.length, timed, exp, ...(cards && { cards }) });
  state.current = null;
  return { ...tell(state, lessons, { exp, learned: session.learned ?? [], firstToday: day.sessions.length === 1 }), cards, extra };
}

/** For the finish screen: what the EXP just added to the days did to level and chapter, and any milestone reached. */
export function tell(state, lessons, { exp, learned, firstToday }) {
  const total = totalExp(state.days);
  const { chapter } = state;
  const milestones = newMilestones(state, lessons).map((m) => m.name);
  rememberMilestones(state, lessons);
  state.chapter = cleared(state, lessons);
  return {
    exp,
    from: levelFor(total - exp),
    to: levelFor(total),
    clearedChapter: state.chapter > chapter ? state.chapter - 1 : null,
    firstToday,
    episode: episodes(state.days),
    learned,
    milestones,
  };
}
