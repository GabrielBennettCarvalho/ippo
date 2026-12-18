// The test after a lesson. The first time you pick the right answer, the second time you say it yourself.
// A question is { ask, answer } to say, or { ask, options, right } to pick from.
import { choices } from "./choices.js";
import { kanaSound, KANA } from "./japanese/romaji.js";
import { QUESTIONS, kanaOf, statusOf } from "./progress.js";
import { shuffle } from "./random.js";

const KANA_QUESTIONS = 8;

/** "Which sound is ぬ?" */
function kanaQuestions(script) {
  const all = [...KANA[script]];
  const sounds = all.map(kanaSound);
  return shuffle(all)
    .slice(0, KANA_QUESTIONS)
    .map((kana) => ({ ask: kana, ...choices(kanaSound(kana), sounds) }));
}

const letters = (html) => new Set(html.replace(/<[^>]+>/g, ""));

/**
 * "Which one means “It's a cat”?" The wrong answers are the lesson's sentences most like the right one,
 * so it takes the grammar to tell them apart and not just one known word.
 */
const toPick = (examples) => ([ja, en]) => {
  const own = letters(ja);
  const shared = (other) => [...letters(other)].filter((c) => own.has(c)).length;
  const others = examples.filter(([, e]) => e !== en).map(([j]) => j);
  return { ask: en, ...choices(ja, others.sort((a, b) => shared(b) - shared(a)).slice(0, 4)) };
};
const toSay = ([ja, en]) => ({ ask: en, answer: ja });

/** lesson: its entry in the lesson list. examples: its sentences, [Japanese, English]. passes: the days it went well. */
export function newCheck(number, lesson, examples, passes = []) {
  const script = kanaOf(lesson);
  const questions = script ? kanaQuestions(script) : shuffle(examples).slice(0, QUESTIONS).map(passes.length ? toSay : toPick(examples));
  return { lesson: number, questions, at: 0, shown: false, picked: null, missed: 0 };
}

export const isOver = (check) => check.at >= check.questions.length;

/** Picks an option, which also shows the right one. */
export function choose(check, option) {
  if (check.shown) return;
  Object.assign(check, { picked: option, shown: true });
  if (option !== check.questions[check.at].right) check.missed++;
}

export function nextQuestion(check, gotIt = true) {
  if (!gotIt) check.missed++;
  Object.assign(check, { at: check.at + 1, shown: false, picked: null });
}

/** Writes down a check without a miss. Returns whether that made the lesson learned. */
export function recordCheck(state, check, date, lessons) {
  if (check.missed) return false;
  const days = (state.checks[check.lesson] ||= []);
  if (!days.includes(date)) days.push(date);
  return statusOf(state, lessons, check.lesson) === "learned";
}

/** Drops a check begun with an older version, whose questions looked different. */
export function withoutOldCheck(holder) {
  if (holder?.check?.questions?.some(Array.isArray)) holder.check = null;
  return holder;
}
