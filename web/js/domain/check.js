// The test after a lesson. Until you pass it once you pick the right answer, after that you say it yourself.
// A question is { ask, answer } to say, or { ask, options, right } to pick from. A reply also has `before`:
// the lines it answers, [Japanese, English], since "Yeah, I am" could be about anything.
// Once answered it says if that was `wrong`, and which option was `picked`.
import { choices, closest } from "./choices.js";
import { kanaSound, KANA } from "./japanese/romaji.js";
import { withoutTags } from "./markup.js";
import { plainEnglish } from "./meaning.js";
import { QUESTIONS, isLearned, kanaOf, wasTested } from "./progress.js";
import { shuffle } from "./random.js";

const KANA_QUESTIONS = 8;
const PER_PART = 2;
const ENOUGH = 6; // more only when the lesson has more parts than this

/**
 * A few at random, the ones missed last time among them, the rest spread evenly over the lesson's parts.
 * askOf: what the question shows for one. partOf: the part it comes from.
 */
function pickSome(all, count, missed, askOf, partOf = () => 0) {
  const left = shuffle(all);
  const picked = [];
  const turn = (x) => (missed.includes(askOf(x)) ? -1 : picked.filter((p) => partOf(p) === partOf(x)).length);
  while (picked.length < count && left.length) {
    const next = left.reduce((a, b) => (turn(b) < turn(a) ? b : a));
    picked.push(...left.splice(left.indexOf(next), 1));
  }
  return shuffle(picked);
}

const partOf = ([, , , part]) => part;

/** Longer lessons ask more, and always something from every part that has sentences. */
export function questionCount(examples) {
  const parts = new Set(examples.map(partOf)).size;
  return Math.max(QUESTIONS, parts, Math.min(ENOUGH, parts * PER_PART));
}

/** "Which sound is ぬ?" */
function kanaQuestions(script, missed) {
  const all = [...KANA[script]];
  const sounds = all.map(kanaSound);
  return pickSome(all, KANA_QUESTIONS, missed, (kana) => kana)
    .map((kana) => ({ ask: kana, ...choices(kanaSound(kana), sounds) }));
}

const letters = (html) => new Set(withoutTags(html));

/**
 * "Which one means “It's a cat”?" The wrong answers are the lesson's sentences most like the right one,
 * so it takes the grammar to tell them apart and not just one known word.
 */
const toPick = (examples) => ([ja, en, before]) => {
  const others = examples.filter(([, e]) => plainEnglish(e) !== plainEnglish(en)).map(([j]) => j);
  return { ask: en, before, ...choices(ja, closest(ja, others, letters, 4)) };
};
const toSay = ([ja, en, before]) => ({ ask: en, before, answer: ja });

/** lesson: its entry in the lesson list. examples: its sentences, [Japanese, English, lines before or null, part]. A second test on a day is practice. */
export function newCheck(number, lesson, examples, state, date) {
  const practice = wasTested(state, number, date);
  const missed = practice ? [] : (state.missed?.[number]?.asks ?? []);
  const script = kanaOf(lesson);
  const english = ([, en]) => en;
  const sentences = () =>
    pickSome(examples, questionCount(examples), missed, english, partOf).map(state.checks[number]?.length ? toSay : toPick(examples));
  return { lesson: number, questions: script ? kanaQuestions(script, missed) : sentences(), at: 0, shown: false, picked: null, missed: [], practice };
}

export const isOver = (check) => check.at >= check.questions.length;

/* ---------- tests left halfway: state.halfway, lesson number → the test ---------- */

const isHalfway = (check) => Boolean(check?.questions) && !isOver(check) && (check.at > 0 || check.shown);

/** Keeps a test you're leaving, if you had answered anything. */
export function setAside(state, check) {
  if (isHalfway(check)) state.halfway[check.lesson] = check;
}

/** Lessons with a test to carry on with. */
export function halfwayLessons(state) {
  const open = state.today?.check;
  return [...new Set([...(isHalfway(open) ? [open.lesson] : []), ...Object.keys(state.halfway).map(Number)])];
}

/** Picks an option, which also shows the right one. */
export function choose(check, option) {
  if (check.shown) return;
  Object.assign(check, { picked: option, shown: true });
  const question = check.questions[check.at];
  Object.assign(question, { picked: option, wrong: option !== question.right });
  if (question.wrong) check.missed.push(question.ask);
}

export function nextQuestion(check, gotIt = true) {
  const question = check.questions[check.at];
  if (!question.options) question.wrong = !gotIt; // for one you pick, that's known since you picked
  if (!gotIt) check.missed.push(question.ask);
  Object.assign(check, { at: check.at + 1, shown: false, picked: null });
}

/** The questions that went wrong. A test begun with an older version only knows what they asked. */
export const missedQuestions = ({ questions, missed }) => questions.filter(({ wrong, ask }) => wrong ?? missed.includes(ask));

/** Writes down how a check went, unless it was practice. Returns whether that made the lesson learned. */
export function recordCheck(state, check, date, lessons) {
  const { lesson, missed } = check;
  delete state.halfway?.[lesson];
  check.practice ||= wasTested(state, lesson, date); // the same test may have been open in two places
  if (check.practice) return false;
  if (missed.length) {
    state.missed[lesson] = { on: date, asks: missed, questions: missedQuestions(check) };
    return false;
  }
  const before = isLearned(state, lessons, lesson);
  delete state.missed[lesson];
  (state.checks[lesson] ||= []).push(date);
  return !before && isLearned(state, lessons, lesson);
}

/** Drops a check begun with an older version, whose questions looked different. A later one only counted its misses. */
export function withoutOldCheck(holder) {
  const { missed } = holder?.check ?? {};
  if (typeof missed === "number") holder.check.missed = Array(missed).fill("");
  if (holder?.check?.questions?.some(Array.isArray)) holder.check = null;
  return holder;
}
