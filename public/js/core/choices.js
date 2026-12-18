// Multiple choice: the right answer among a few others that could be mistaken for it.
import { shuffle } from "./random.js";

/** Up to `count` options in random order. The others come from `pool`; anything equal to the answer is left out. */
export function choices(answer, pool, count = 3) {
  const others = shuffle([...new Set(pool)].filter((x) => x !== answer)).slice(0, count - 1);
  const options = shuffle([answer, ...others]);
  return { options, right: options.indexOf(answer) };
}
