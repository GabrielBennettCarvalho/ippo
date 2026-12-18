// The grammar check: a few of a lesson's example sentences, to see if it stuck.
import { shuffle } from "./random.js";
import { QUESTIONS, statusOf } from "./progress.js";

export const newCheck = (lesson, examples) => ({
  lesson,
  questions: shuffle(examples).slice(0, QUESTIONS),
  at: 0,
  shown: false,
  missed: 0,
});

/** Moves on to the next question. Returns whether there is one. */
export function answerCheck(check, gotIt) {
  if (!gotIt) check.missed++;
  check.at++;
  check.shown = false;
  return check.at < check.questions.length;
}

/** Writes down a check without a miss. Returns whether that made the lesson learned. */
export function recordCheck(state, check, date, lessons) {
  if (check.missed) return false;
  const days = (state.checks[check.lesson] ||= []);
  if (!days.includes(date)) days.push(date);
  return statusOf(state, lessons, check.lesson) === "learned";
}
