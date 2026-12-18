// Draws every screen and every step once, which finds a missing import or a value that isn't there.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../../public/js/app/store.js";
import { dateKey, newSession, STEPS } from "../../public/js/core/session.js";
import { doneView } from "../../public/js/ui/views/done.js";
import { guideView } from "../../public/js/ui/views/guide.js";
import { homeView } from "../../public/js/ui/views/home.js";
import { roadmapView } from "../../public/js/ui/views/roadmap.js";
import { sessionView } from "../../public/js/ui/views/session.js";
import { settingsView } from "../../public/js/ui/views/settings.js";
import { wordsView } from "../../public/js/ui/views/words.js";
import { STEP_BODIES } from "../../public/js/ui/steps.js";

const now = () => new Date();
const cat = { word: "猫", reading: "ねこ", meaning: "cat", meanings: ["cat"] };

function filled() {
  const store = createStore({ read: () => ({}), write() {} }, now);
  const { state, ui } = store;
  Object.assign(state, { saved: [cat], grammarIndex: 6, current: newSession(60, dateKey(now()), false) });
  state.days["2026-12-16"] = { sessions: [{ length: 30, exp: 30 }] };
  Object.assign(ui.anki, { status: "ok", decks: ["Kaishi"], due: { review: 1, learn: 2 }, reviewed: 3, words: [cat] });
  ui.lessons[6] = { parts: Array(4).fill({ title: "Part", words: "", html: "<p>Text</p>" }) };
  Object.assign(ui, { query: "cat", results: [cat] });
  const level = { level: 1, into: 0, need: 40 };
  ui.last = { exp: 60, from: level, to: { ...level, level: 2 }, clearedChapter: 0, firstToday: true, episode: 1, learned: [5] };
  return store;
}

const views = { homeView, sessionView, doneView, roadmapView, guideView, wordsView, settingsView };
const check = (html) => assert.doesNotMatch(html, /undefined|NaN|\[object/);

test("every screen draws, filled in and on the first day", () => {
  for (const view of Object.values(views)) {
    check(view(filled()));
    check(view(createStore({ read: () => ({}), write() {} }, now)));
  }
});

test("every step has something to show", () => {
  assert.deepEqual(Object.keys(STEP_BODIES).sort(), Object.keys(STEPS).sort());
  for (const body of Object.values(STEP_BODIES)) check(body(filled()));
  const asking = filled();
  asking.state.current.check = { lesson: 5, questions: [["猫だ。", "It's a cat."]], at: 0, shown: true };
  check(STEP_BODIES.grammar(asking));
});
