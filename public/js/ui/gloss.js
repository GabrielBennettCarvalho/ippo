// data-gloss: Japanese the app wrote itself, whose meaning here isn't the dictionary's first guess.
import { esc } from "./html.js";

/** The attributes for an element that holds such a word. */
export const gloss = (reading, meaning, word = "") =>
  `data-gloss="${esc(`${reading}|${meaning}`)}"${word ? ` data-word="${esc(word)}"` : ""}`;

/** What gloss() wrote on an element, as a dictionary entry. */
export function readGloss(element) {
  const [reading, meaning] = element.dataset.gloss.split("|");
  return { word: element.dataset.word || element.textContent.trim(), reading, kind: "", meanings: [meaning], how: [] };
}
