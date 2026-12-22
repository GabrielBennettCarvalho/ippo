// The test after a lesson. Until you pass it once you pick the right answer, after that you say it yourself.
// A question is { ask, answer } to say, or { ask, options, right } to pick from. A reply also has `before`:
// the lines it answers, [Japanese, English], since "Yeah, I am" could be about anything.
import { choices } from "./choices.js";
import { kanaSound, KANA } from "./japanese/romaji.js";
import { withoutTags } from "./markup.js";
import { QUESTIONS, isLearned, kanaOf, wasTested } from "./progress.js";
import { shuffle } from "./random.js";

const KANA_QUESTIONS = 8;
const SAY_QUESTIONS = 5;

/** A few at random, the ones missed last time among them. askOf: what the question shows for one. */
function pickSome(all, count, missed, askOf) {
  const isMissed = (x) => missed.includes(askOf(x));
  return shuffle(shuffle(all).sort((a, b) => isMissed(b) - isMissed(a)).slice(0, count));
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
  const own = letters(ja);
  const shared = (other) => [...letters(other)].filter((c) => own.has(c)).length;
  const others = examples.filter(([, e]) => e !== en).map(([j]) => j);
  return { ask: en, before, ...choices(ja, others.sort((a, b) => shared(b) - shared(a)).slice(0, 4)) };
};
const toSay = ([ja, en, before]) => ({ ask: en, before, answer: ja });

/** lesson: its entry in the lesson list. examples: its sentences, [Japanese, English, lines before]. A second test on a day is practice. */
export function newCheck(number, lesson, examples, state, date) {
  const practice = wasTested(state, number, date);
  const missed = practice ? [] : (state.missed?.[number]?.asks ?? []);
  const script = kanaOf(lesson);
  const english = ([, en]) => en;
  const sentences = () =>
    state.checks[number]?.length
      ? pickSome(examples, SAY_QUESTIONS, missed, english).map(toSay)
      : pickSome(examples, QUESTIONS, missed, english).map(toPick(examples));
  return { lesson: number, questions: script ? kanaQuestions(script, missed) : sentences(), at: 0, shown: false, picked: null, missed: [], practice };
}

export const isOver = (check) => check.at >= check.questions.length;

/** Picks an option, which also shows the right one. */
export function choose(check, option) {
  if (check.shown) return;
  Object.assign(check, { picked: option, shown: true });
  const { ask, right } = check.questions[check.at];
  if (option !== right) check.missed.push(ask);
}

export function nextQuestion(check, gotIt = true) {
  if (!gotIt) check.missed.push(check.questions[check.at].ask);
  Object.assign(check, { at: check.at + 1, shown: false, picked: null });
}

/** Writes down how a check went, unless it was practice. Returns whether that made the lesson learned. */
export function recordCheck(state, check, date, lessons) {
  const { lesson, missed } = check;
  check.practice ||= wasTested(state, lesson, date); // the same test may have been open in two places
  if (check.practice) return false;
  if (missed.length) {
    state.missed[lesson] = { on: date, asks: missed };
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
