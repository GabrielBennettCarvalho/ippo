// Multiple choice: the right answer among a few others that could be mistaken for it.
import { couldMeanTheSame, mainWords, nearMeanings } from "./meaning.js";
import { shuffle } from "./random.js";

const MEANINGS = 4; // a sentence in two tenses, with and without "not"

/** Up to `count` options in random order. The others come from `pool`; anything equal to the answer is left out. */
export function choices(answer, pool, count = 3) {
  const others = shuffle([...new Set(pool)].filter((x) => x !== answer)).slice(0, count - 1);
  const options = shuffle([answer, ...others]);
  return { options, right: options.indexOf(answer) };
}

/** From 0, nothing in common, to 1. A long text has more of everything, so what isn't shared counts against it. */
function closeness(a, b) {
  const shared = [...a].filter((part) => b.has(part)).length;
  return (2 * shared) / (a.size + b.size || 1);
}

/** The few of `others` most like `own`. partsOf: the set of what to compare in one, such as its letters. */
export function closest(own, others, partsOf, count) {
  const parts = partsOf(own);
  const near = new Map(others.map((other) => [other, closeness(parts, partsOf(other))]));
  return [...near.keys()].sort((a, b) => near.get(b) - near.get(a)).slice(0, count);
}

/**
 * What a sentence means, among what it would mean with another ending, so knowing its words isn't enough.
 * Where the ending can't be changed, the closest of the other sentences fill up. Both have { sentence, translation }.
 */
export function meaningChoices(own, sentences) {
  const { sentence, translation } = own;
  const near = nearMeanings(sentence, translation);
  const others = sentences.filter((s) => s.translation && !couldMeanTheSame(s, own)).map((s) => s.translation);
  const fill = closest(translation, others, mainWords, MEANINGS - 1 - near.length);
  return choices(translation, [...near, ...fill], MEANINGS);
}
