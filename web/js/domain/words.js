// How a word is shown.
import { romaji } from "./japanese/romaji.js";

/** Romaji for a word that has a reading, or is kana already; "" when switched off. */
export const romajiOf = (word, settings) => (settings.romaji ? romaji(word.reading || word.word) : "");
