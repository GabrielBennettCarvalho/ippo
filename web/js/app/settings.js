import { DEFAULTS } from "./store.js";

export const createSettings = ({ state, update }) => ({
  change: (changes) => update(() => Object.assign(state.settings, changes)),
  setTarget: (length, reviews) => update(() => (state.settings.targets[length] = Math.max(1, Math.round(reviews || 1)))),
  setKanaUrl: (url) => update(() => (state.settings.kanaUrl = url.trim() || DEFAULTS.settings.kanaUrl)),
  setLesson: (lesson) => update(() => Object.assign(state, { grammarIndex: lesson, grammarPart: 0 })),
});
