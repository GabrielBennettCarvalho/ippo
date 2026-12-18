import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../../public/js/app/store.js";
import { createNavigation } from "../../public/js/app/navigation.js";
import { createAnki } from "../../public/js/app/anki.js";
import { createGrammar } from "../../public/js/app/grammar.js";
import { createSession } from "../../public/js/app/session.js";
import { LESSONS } from "../../public/data/guide/index.js";

const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

/** The app without a browser: Anki, the lesson files and the saved state are stand-ins. */
function ippo(saved, { loadLesson = async () => ({ examples: ["a", "b", "c", "d"] }), status = "ok" } = {}) {
  let time = new Date(2026, 11, 18, 12).getTime();
  const store = createStore({ read: () => saved, write() {} }, () => new Date(time));
  const cards = {
    connect: async () => status,
    deckNames: async () => ["Default", "Kaishi"],
    reviewedToday: async () => 5,
    deckDue: async () => ({ review: 1, learn: 0, fresh: 0 }),
    studiedCards: async () => 158,
    wordsToUse: async () => [{ word: "猫", reading: "ねこ", meaning: "cat" }],
  };
  const anki = createAnki(store, cards);
  const grammar = createGrammar(store, { loadLesson, finishStep: (s) => session.finishStep(s) });
  const session = createSession(store, { anki, grammar, go: (view) => navigation.go(view) });
  const navigation = createNavigation(store, { session });
  return { ...store, anki, grammar, session, navigation, wait: (seconds) => (time += seconds * 1000) };
}

test("a whole session: Anki, an older lesson's questions, reading, speaking, stamp", async () => {
  const last = LESSONS[5].parts - 1;
  const app = ippo({ grammarIndex: 5, grammarPart: last, checks: { 4: ["2026-12-16"] } });
  const { state, ui } = app;
  app.session.start(30);
  app.wait(90);
  app.session.finishStep("done");
  await settled();
  assert.deepEqual([state.settings.deck, state.known, state.current.steps[0].elapsed], ["Kaishi", 158, 90]);

  assert.equal(state.current.check.lesson, 4);
  for (let i = 0; i < 3; i++) await app.grammar.answer(true);
  assert.deepEqual([state.current.check, state.current.learned], [null, [4]]);

  app.grammar.turnPage(1); // finishes lesson 5, which asks about it
  await settled();
  assert.deepEqual([state.grammarIndex, state.current.check.lesson], [6, 5]);
  for (let i = 0; i < 3; i++) await app.grammar.answer(i > 0); // one miss
  await settled();
  assert.deepEqual([state.checks[5], ui.anki.words.length], [undefined, 1]);

  app.session.finishStep("done");
  assert.deepEqual([ui.view, ui.last.exp, state.days["2026-12-18"].sessions.length], ["done", 30, 1]);
});

test("the clock stops while you're on another screen", () => {
  const app = ippo({});
  app.session.start(10);
  app.wait(60);
  app.navigation.go("home");
  app.wait(600);
  app.navigation.go("session");
  app.wait(30);
  app.session.togglePause();
  assert.equal(app.state.current.steps[0].elapsed, 90);
});

test("lessons that don't load are asked about another day", async () => {
  const app = ippo({ grammarIndex: 6, checks: {} }, { loadLesson: () => Promise.reject(new Error("offline")), status: "offline" });
  app.session.start(30);
  app.session.finishStep("done");
  await settled();
  assert.deepEqual([app.state.current.check, app.state.checks, app.ui.anki.status], [null, {}, "offline"]);
});
