// Two kinds of progress:
// - Level: effort. Every minute of a finished step is 1 EXP, so any session moves it.
// - Chapter: skill. Reaching the next one takes words, grammar and days, not time.

const TADOKU = (level) => ["Picture books, level " + level, `https://tadoku.org/japanese/book-search/?level=l${level}`];
const NATURAL = ["Beginner videos", "https://nijapanese.com/watch"];
const JITEN = ["Shows and books by difficulty", "https://jiten.moe/decks/media"];
const NATIVELY = ["Natively, graded by learners", "https://learnnatively.com/"];

export const CHAPTERS = [
  {
    no: "第一章", jp: "旅立ち", reading: "たびだち", name: "Setting out",
    goals: { words: 100, lessons: 4, days: 3 },
    enjoy: { text: "Watch what you like, English subs are fine. Just notice the words you know.", links: [TADOKU(0), NATURAL] },
  },
  {
    no: "第二章", jp: "見習い", reading: "みならい", name: "Apprentice",
    goals: { words: 500, lessons: 15, days: 20 },
    enjoy: { text: "Rewatch something you know well, and try one scene without reading the subs.", links: [TADOKU(1), NATURAL] },
  },
  {
    no: "第三章", jp: "冒険者", reading: "ぼうけんしゃ", name: "Adventurer",
    goals: { words: 1000, lessons: 33, days: 50 },
    enjoy: { text: "Time for Japanese subs. Pick something easy and let the unknown words go by.", links: [JITEN, TADOKU(2)] },
  },
  {
    no: "第四章", jp: "一人前", reading: "いちにんまえ", name: "On your own feet",
    goals: { words: 1500, lessons: 46, days: 100 },
    enjoy: { text: "Japanese subs. Save a word only when you keep meeting it.", links: [JITEN, NATIVELY] },
  },
  {
    no: "第五章", jp: "達人", reading: "たつじん", name: "Master",
    goals: { lessons: 56, days: 200 },
    enjoy: { text: "No subs, or a whole book. Your pick.", links: [JITEN, NATIVELY] },
  },
];

const GOAL_NAMES = { words: "words studied", lessons: "grammar learned", days: "days" };

/** The goals of a chapter with how far along each one is. */
export const goalsOf = (chapter, have) =>
  Object.entries(CHAPTERS[chapter].goals).map(([id, need]) => {
    const now = Math.min(have[id] ?? 0, need);
    return { name: GOAL_NAMES[id], now, need, done: now >= need };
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

export const QUESTIONS = 3;
const DAYS_TO_LEARN = 2;

/**
 * Where a lesson stands: "new", "read" or "learned".
 * passed: the days all its questions went well. Lessons without example sentences
 * (the writing system, numbers) have nothing to ask, so reading them is enough.
 */
export function lessonStatus(lesson, isRead, passed = []) {
  if (!isRead) return "new";
  return lesson.examples < QUESTIONS || passed.length >= DAYS_TO_LEARN ? "learned" : "read";
}

/** Read lessons still to be learned, oldest first, leaving out any passed today. */
export const lessonsToCheck = (lessons, readCount, checks, today) =>
  lessons.flatMap((l, i) => (lessonStatus(l, i < readCount, checks[i]) === "read" && !checks[i]?.includes(today) ? [i] : []));
