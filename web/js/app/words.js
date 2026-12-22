// The dictionary and the words you keep from it.
import { search } from "../domain/japanese/dictionary.js";
import { toggleSaved } from "../domain/words.js";

/** loadDictionary: from io/data.js */
export function createWords({ state, ui, update, record }, loadDictionary) {
  let dictionary = null;

  function find(query) {
    ui.query = query;
    ui.results = dictionary ? search(dictionary, query) : null;
  }

  return {
    loadDictionary,
    async open() {
      if (dictionary) return;
      dictionary = await loadDictionary().catch(() => null);
      update(() => find(ui.query));
    },
    clear: () => update(() => find("")),
    /** Doesn't redraw: replacing the search box would interrupt typing Japanese. */
    search: (query) => record(() => find(query)),
    /** Elsewhere than on the word list, a redraw would replace the text a popup points at. */
    toggle: (entry) => (ui.view === "words" ? update : record)(() => (state.saved = toggleSaved(state.saved, entry))),
    /** The tip about clicking words has done its job. */
    markUsed: () => state.lookedUp || record(() => (state.lookedUp = true)),
  };
}
