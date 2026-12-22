// Two kinds of progress:
// - Level: effort. Every minute of a finished step is 1 EXP, so any session moves it. Anki cards past the goal add to it.
// - Chapter: skill. Reaching the next one takes words, grammar and days, not time.

export const CHAPTERS = [
  {
    no: "第一章", jp: "旅立ち", reading: "たびだち", name: "Setting out",
    goals: { words: 100, lessons: 4, days: 3 },
    aim: "Kana, your first words, and getting used to the sound of it.",
    speaking: "repeat", // see STAGES in ui/speaking.js
  },
  {
    no: "第二章", jp: "見習い", reading: "みならい", name: "Apprentice",
    goals: { words: 500, lessons: 15, days: 20 },
    aim: "Basic grammar. Enough to follow simple sentences.",
    speaking: "recall", // see STAGES in ui/speaking.js
  },
  {
    no: "第三章", jp: "冒険者", reading: "ぼうけんしゃ", name: "Adventurer",
    goals: { words: 1000, lessons: 33, days: 50 },
    aim: "Essential grammar, and your first reading and shows made for learners.",
    speaking: "swap", // see STAGES in ui/speaking.js
  },
  {
    no: "第四章", jp: "一人前", reading: "いちにんまえ", name: "On your own feet",
    goals: { words: 1500, lessons: 46, days: 100 },
    aim: "Easy shows and books. Look up what you keep meeting.",
    speaking: "own", // see STAGES in ui/speaking.js
  },
  {
    no: "第五章", jp: "達人", reading: "たつじん", name: "Master",
    goals: { lessons: 56, days: 200 },
    aim: "Shows and books made for Japanese people, and talking with them.",
    speaking: "own", // see STAGES in ui/speaking.js
  },
];

const GOAL_NAMES = { words: "words you know well", lessons: "grammar lessons learned", days: "days studied" };

/** The goals of a chapter with how far along each one is. */
export const goalsOf = (chapter, have) =>
  Object.entries(CHAPTERS[chapter].goals).map(([kind, need]) => {
    const now = Math.min(have[kind] ?? 0, need);
    return { kind, name: GOAL_NAMES[kind], now, need, done: now >= need };
  });

const isCleared = (chapter, have) => goalsOf(chapter, have).every((g) => g.done);

/** How many chapters are behind you. */
export function chaptersCleared(have) {
  let n = 0;
  while (n < CHAPTERS.length && isCleared(n, have)) n++;
  return n;
}

/** Level 2 takes 40 EXP, and each level after takes 20 more than the last. */
export function levelFor(exp) {
  let level = 1;
  let need = 40;
  let into = exp;
  while (into >= need) {
    into -= need;
    level++;
    need += 20;
  }
  return { level, into, need };
}

/** Sessions from before levels existed count their full length. */
export const totalExp = (days) =>
  Object.values(days).reduce((sum, day) => sum + day.sessions.reduce((s, x) => s + (x.exp ?? x.length), 0), 0);

/* ---------- grammar: read, then learned ---------- */

export const QUESTIONS = 3; // the fewest a test has
const DAYS_TO_LEARN = 2;
const ROUNDS = [7, 30]; // days until a learned lesson is asked about again, each counted from the time before

/** From one day to another, both as "2026-12-18". */
export const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86_400_000);

/** The two lessons that are tested on the kana themselves: "hiragana" or "katakana". */
export const kanaOf = ({ title }) => ({ Hiragana: "hiragana", Katakana: "katakana" })[title] ?? null;

/** A few lessons (numbers, what kanji are) have nothing to ask about, so reading them is enough. */
export const hasTest = (lesson) => lesson.examples >= QUESTIONS || kanaOf(lesson) !== null;

/**
 * Where a lesson stands: "new", "read" (not tested yet), "passed" (once) or "learned" (on two days).
 * A test can be taken without reading the lesson. passed: the days it went well.
 */
export function lessonStatus(lesson, isRead, passed = []) {
  if (passed.length) return passed.length >= DAYS_TO_LEARN ? "learned" : "passed";
  if (!isRead) return "new";
  return hasTest(lesson) ? "read" : "learned";
}

/** Days until a learned lesson's next round, 0 when it's due, null after the last. Tests taken in between don't put it off. */
function daysToRound(passed, today) {
  let last = passed[DAYS_TO_LEARN - 1];
  for (const wait of ROUNDS) {
    const next = passed.find((day) => daysFrom(last, day) >= wait);
    if (!next) return Math.max(0, wait - daysFrom(last, today));
    last = next;
  }
  return null;
}

/** Only the first test of a lesson counts on any day. */
export const wasTested = (state, i, date) => Boolean(state.checks[i]?.includes(date)) || state.missed?.[i]?.on === date;

/** Days until a lesson's test is due, 0 for today, null when there's none to come. */
function daysToTest(state, lessons, i, today, readCount) {
  const passed = state.checks[i] ?? [];
  const status = lessonStatus(lessons[i], i < readCount, passed);
  if (status === "new" || !hasTest(lessons[i]) || state.already?.includes(i)) return null;
  if (status !== "learned" || state.missed?.[i]) return wasTested(state, i, today) ? 1 : 0;
  return daysToRound(passed, today);
}

/**
 * Lessons whose test is due: read ones still to be learned, oldest first, then learned ones whose turn has come
 * round again or that went wrong last time. readCount: how many are read.
 */
export function lessonsToCheck(state, lessons, today, readCount = state.grammarIndex) {
  const due = lessons.map((_, i) => i).filter((i) => daysToTest(state, lessons, i, today, readCount) === 0);
  const learned = (i) => (state.checks[i]?.length ?? 0) >= DAYS_TO_LEARN;
  return [...due.filter((i) => !learned(i)), ...due.filter(learned)];
}

/** Tests that come on a later day, the nearest first: [{ lesson, days }]. */
export const testsAhead = (state, lessons, today) =>
  lessons
    .map((_, lesson) => ({ lesson, days: daysToTest(state, lessons, lesson, today, state.grammarIndex) }))
    .filter(({ days }) => days > 0)
    .sort((a, b) => a.days - b.days);

/* ---------- where you stand, from the saved state ---------- */

/** Every day you studied is an episode. */
export const episodes = (days) => Object.values(days).filter((d) => d.sessions?.length).length;

/** Whether a day ("2026-12-18") has its stamp. */
export const isStamped = (days, day) => Boolean(days[day]?.sessions.length);

/** The number of the episode you're in: today's, or the next one while today isn't stamped. */
export const episodeNow = (days, today) => episodes(days) + (isStamped(days, today) ? 0 : 1);

export const statusOf = (state, lessons, i) =>
  state.already?.includes(i) ? "learned" : lessonStatus(lessons[i], i < state.grammarIndex, state.checks[i]);
export const isLearned = (state, lessons, i) => statusOf(state, lessons, i) === "learned";
export const learnedCount = (state, lessons) => lessons.filter((_, i) => isLearned(state, lessons, i)).length;

export const standing = (state, lessons) => ({
  words: state.known,
  lessons: learnedCount(state, lessons),
  days: episodes(state.days),
});

/** How many chapters are behind you. state.chapter remembers, so it never goes back down. */
export const cleared = (state, lessons) => Math.max(state.chapter, chaptersCleared(standing(state, lessons)));
/** Where a chapter lies on the road. clearedCount: how many are behind you. */
export const placeOnRoad = (chapter, clearedCount) =>
  chapter < clearedCount ? "past" : chapter === clearedCount ? "now" : "ahead";
export const chapterNow = (state, lessons) => Math.min(cleared(state, lessons), CHAPTERS.length - 1);
