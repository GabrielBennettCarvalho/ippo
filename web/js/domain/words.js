// The list of words you saved: [{ word, reading, meanings }], newest first.
import { romaji } from "./japanese/romaji.js";

const same = (a) => (b) => a.word === b.word && a.reading === b.reading;

export const isSaved = (saved, entry) => saved.some(same(entry));

/** The list with the word taken out if it was there, else put in front. */
export const toggleSaved = (saved, entry) =>
  isSaved(saved, entry)
    ? saved.filter((w) => !same(entry)(w))
    : [{ word: entry.word, reading: entry.reading, meanings: entry.meanings }, ...saved];

/** Romaji for a word that has a reading, or is kana already; "" when switched off. */
export const romajiOf = (word, settings) => (settings.romaji ? romaji(word.reading || word.word) : "");
