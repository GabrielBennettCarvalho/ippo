// ippo's own data files: the grammar guide and the dictionary.
import { buildDictionary } from "../domain/japanese/dictionary.js";

// Relative to the page, because GitHub Pages serves ippo from /ippo/ and not from the root.
const read = (path) =>
  fetch(`data/${path}`).then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${path}: ${r.status}`))));

/** Loads each thing once. A failure is forgotten, so the next call tries again. */
function once(load) {
  const kept = new Map();
  return (key) => {
    if (!kept.has(key)) {
      const loading = load(key);
      kept.set(key, loading);
      loading.catch(() => kept.delete(key));
    }
    return kept.get(key);
  };
}

export const loadLesson = once((i) => read(`guide/${String(i).padStart(2, "0")}.json`));

export const loadDictionary = once(async () =>
  buildDictionary(...(await Promise.all([read("dict/words.json"), read("guide/vocab.json")]))),
);
