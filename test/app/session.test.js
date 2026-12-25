import test from "node:test";
import assert from "node:assert/strict";
import { createSpeaking } from "../../web/js/app/speaking.js";
import { createStore } from "../../web/js/app/store.js";
import { createNavigation } from "../../web/js/app/navigation.js";
import { createAnki } from "../../web/js/app/anki.js";
import { createGrammar } from "../../web/js/app/grammar.js";
import { createSession } from "../../web/js/app/session.js";
import { createToday } from "../../web/js/app/today.js";
import { LESSONS } from "../../web/data/guide/index.js";

const settled = () => new Promise((resolve) => setTimeout(resolve, 5));

/** The app without a browser: Anki, the lesson files and the saved state are stand-ins. */
function ippo(saved, { loadLesson = async () => ({ examples: ["a", "b", "c", "d"].map((x) => [x, `${x} in English`]) }), status = "ok" } = {}) {
  let time = new Date(2026, 11, 18, 12).getTime();
  const store = createStore({ read: () => saved, write() {} }, () => new Date(time));
  const cards = {
    connect: async () => status,
    deckNames: async () => ["Default", "Kaishi"],
    reviewed: 5,
    reviewedToday: async () => cards.reviewed,
    deckDue: async () => ({ review: 40, learn: 0, fresh: 0 }),
    knownCards: async () => 73,
    sentencesToSay: async () => ["猫だ。", "犬だ。", "魚だ。", "人だ。"].map((sentence) => ({ sentence, translation: `${sentence} in English`, audio: "a.mp3" })),
    sound: async (file) => `data:${file}`,
  };
  const anki = createAnki(store, cards);
  const go = (view) => navigation.go(view);
  const today = createToday(store, { anki, go });
  const grammar = createGrammar(store, { loadLesson, finishStep: (s) => session.finishStep(s), today, go });
  const played = [];
  const speaking = createSpeaking(store, { cards, play: async (url) => played.push(url), loadLesson, finishStep: (s) => session.finishStep(s), today, go });
  const session = createSession(store, { anki, grammar, speaking, today, go });
  const navigation = createNavigation(store, { home: { enter: today.celebrate }, session, guide: { enter: grammar.openGuide }, speak: { enter: () => speaking.open() } }, today.notice);
  /** Goes through the test on screen with this many wrong answers. */
  const takeTest = async (wrong = 0) => {
    const { check } = ui().view === "check" ? store.state.today : store.state.current;
    for (const q of check.questions) {
      const good = wrong-- <= 0;
      if (q.options) grammar.choose(good ? q.right : (q.right + 1) % 3);
      grammar.next(q.options ? true : good);
    }
    await settled();
  };
  const ui = () => store.ui;
  return { ...store, takeTest, cards, anki, grammar, speaking, played, today, session, navigation, wait: (seconds) => (time += seconds * 1000) };
}

test("a whole session: Anki, an older lesson's test, reading, speaking, stamp", async () => {
  const last = LESSONS[5].parts - 1;
  const passed = ["2026-12-16", "2026-12-17"];
  const app = ippo({ grammarIndex: 5, grammarPart: last, checks: { 1: passed, 2: passed, 4: ["2026-12-16"] } });
  const { state, ui } = app;
  app.session.start(30);
  app.wait(90);
  app.session.finishStep("done");
  await settled();
  assert.deepEqual([state.settings.deck, state.known, state.current.steps[0].elapsed], ["Kaishi", 73, 90]);
  assert.deepEqual(state.knownOn, { "2026-12-18": 73 });

  assert.deepEqual([state.current.check.lesson, state.current.check.questions[0].options], [4, undefined]); // say it this time
  await app.takeTest();
  assert.deepEqual(state.current.learned, [4]);
  await app.grammar.leaveCheck();
  assert.equal(state.current.check, null);

  app.grammar.turnPage(1); // finishes lesson 5, so its test comes
  await settled();
  assert.deepEqual([state.grammarIndex, state.current.check.lesson], [6, 5]);
  await app.takeTest(1);
  assert.deepEqual([state.checks[5], state.missed[5].on], [undefined, "2026-12-18"]);
  await app.grammar.leaveCheck();
  await settled();
  assert.equal(ui.speaking.cards.length, 3);

  for (let i = 0; i < 3; i++) app.speaking.next();
  assert.deepEqual([ui.view, ui.last.exp, state.days["2026-12-18"].sessions.length], ["done", 30, 1]);
});

test("twice the cards a session asks for: the count is kept and the extra ones earn EXP", async () => {
  const app = ippo({});
  const { state, ui, cards } = app;
  await app.anki.refresh({ connect: true });
  app.session.start(10);
  cards.reviewed = 60; // the goal is 30
  await app.today.poll();
  app.session.finishStep("done");
  assert.deepEqual([ui.view, ui.last.cards, ui.last.extra, ui.last.exp], ["done", 60, 30, 18]);
  assert.equal(state.days["2026-12-18"].sessions[0].cards, 60);
});

test("without Anki, or when you skip it, no cards are counted", async () => {
  const app = ippo({}, { status: "offline" });
  await app.anki.refresh({ connect: true });
  app.session.start(10);
  app.session.finishStep("done");
  assert.deepEqual([app.ui.last.cards, app.ui.last.extra, app.ui.last.exp], [undefined, 0, 10]);
  const skipped = ippo({});
  await skipped.anki.refresh({ connect: true });
  skipped.session.start(30);
  skipped.session.finishStep("skipped");
  assert.equal(skipped.state.current.steps[0].cards, undefined);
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

const PASSED = ["2026-12-16", "2026-12-17"];
const upTo = (n) => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, PASSED]));

test("a day without pressing anything first: Anki, a part, speaking, stamp", async () => {
  const app = ippo({ grammarIndex: 6, grammarPart: 1, checks: upTo(6) });
  const { state, ui, today } = app;
  const done = () => state.today.items.filter((i) => i.done).map((i) => i.id);
  await app.anki.refresh({ connect: true });
  await today.poll();
  assert.deepEqual(done(), []); // 5 reviews so far

  app.cards.reviewed = 10;
  await today.poll();
  assert.deepEqual(done(), ["anki"]);

  app.navigation.go("guide");
  app.grammar.finishPart();
  assert.deepEqual([state.grammarPart, ui.view, done()], [2, "home", ["anki", "read"]]);

  app.wait(120);
  app.navigation.go("speak");
  await settled();
  const [card] = ui.speaking.cards;
  assert.equal(card.options[card.right], card.translation);
  app.speaking.understand(card.right);
  await app.speaking.listen();
  for (let i = 0; i < 3; i++) app.speaking.next();
  assert.deepEqual([app.played, ui.view, ui.last.exp, ui.last.firstToday], [["data:a.mp3"], "done", 10, true]);
  assert.equal(state.days["2026-12-18"].sessions.length, 1);
  assert.deepEqual([state.today.items.at(-1).id, state.today.items.at(-1).goal], ["anki", 20]);
  app.navigation.go("home");
  assert.equal(ui.view, "home"); // celebrated once
});

test("a lesson read from the menu ends in its test: a miss is the day's grammar too, and comes back tomorrow", async () => {
  const last = LESSONS[6].parts - 1;
  const app = ippo({ grammarIndex: 6, grammarPart: last, checks: upTo(6) });
  const { state, ui } = app;
  const read = () => state.today.items[1].done;
  app.navigation.go("guide");
  app.grammar.turnPage(1);
  await settled();
  assert.deepEqual([ui.view, state.grammarIndex, state.today.check.lesson, read()], ["check", 7, 6, false]);
  await app.takeTest(1);
  assert.deepEqual([state.checks[6], state.missed[6].asks.length, read()], [undefined, 1, true]);
  await app.grammar.again();
  await app.takeTest(); // practice
  assert.deepEqual([state.checks[6], state.today.items.filter((i) => i.done).length], [undefined, 1]);
  await app.grammar.leaveCheck("guide");
  assert.deepEqual([ui.view, ui.guide.lesson, state.today.check], ["guide", 7, null]);

  app.wait(86_400);
  app.today.begin();
  assert.deepEqual(state.today.items[1], { id: "check", lesson: 6, done: false });
  await app.grammar.ask(6);
  await app.takeTest();
  assert.deepEqual([state.checks[6], state.missed, read()], [["2026-12-19"], {}, true]);
});

test("a test from the plan ticks itself off when it goes well", async () => {
  const app = ippo({ grammarIndex: 5, grammarPart: 0, checks: upTo(4) });
  const { state, ui } = app;
  await app.grammar.ask(4);
  assert.deepEqual([ui.view, state.today.items[1]], ["check", { id: "check", lesson: 4, done: false }]);
  await app.takeTest();
  assert.equal(state.today.items[1].done, true);
});

test("a while of anything earns the stamp too, time away doesn't", () => {
  const app = ippo({ grammarIndex: 6, grammarPart: 0, checks: upTo(6) });
  app.navigation.go("guide");
  app.today.did("read", { lesson: 6, part: 0 });
  for (let i = 0; i < 9; i++) app.wait(60), app.today.notice(), app.today.everySecond();
  assert.deepEqual(app.state.days, {});
  app.wait(7200); // asleep
  app.today.notice();
  assert.equal(Math.round(app.state.today.elapsed / 60), 14); // nine minutes and the five it waits
  app.today.everySecond();
  assert.equal(app.state.days["2026-12-18"].sessions.length, 1);
});

test("looking at the main page isn't studying", () => {
  const app = ippo({});
  app.today.notice();
  assert.equal(app.state.today, null);
});

test("without Anki, the sentences come from a lesson you've read", async () => {
  const app = ippo({ grammarIndex: 6 }, { loadLesson: async () => ({ examples: [["<mark>猫</mark>だ。", "It's a cat."], ["うん。", "Yeah.", [["猫？", "A cat?"]]]] }) });
  await app.speaking.start(); // no deck chosen yet
  assert.deepEqual(app.ui.speaking.cards.map((c) => [c.sentence, c.audio]), [["猫だ。", ""]]);
});

test("speaking goes on for as long as you like", async () => {
  const app = ippo({ settings: { deck: "Kaishi" } });
  app.today.did("speak"); // on the plan already
  app.navigation.go("speak");
  await settled();
  for (let i = 0; i < 3; i++) app.speaking.next();
  assert.deepEqual([app.ui.view, app.ui.speaking], ["speak", { done: true }]);
  app.navigation.go("home");
  app.navigation.go("speak");
  await settled();
  assert.equal(app.ui.speaking.cards.length, 3);
});

test("saying you know hiragana: no lesson, no test, no fuss, and it can be taken back", async () => {
  const app = ippo({ grammarIndex: 2, grammarPart: 0, checks: {} }); // hiragana read, its test still to pass
  const { state, ui, grammar } = app;
  app.today.begin();
  assert.deepEqual(state.today.items[1], { id: "check", lesson: 1, done: false });
  grammar.setKnown("hiragana", true);
  assert.deepEqual([state.already, state.today.items[1]], [[1], { id: "read", done: false }]);

  app.navigation.go("guide"); // at katakana
  grammar.skipKana("katakana");
  await settled();
  assert.deepEqual([ui.guide.lesson, state.grammarIndex, state.reached.includes("lessons-3")], [3, 3, true]);

  grammar.setKnown("hiragana", false);
  assert.deepEqual([state.already, state.grammarIndex], [[2], 3]);
  assert.equal(await grammar.ask(1), undefined);
  assert.equal(ui.view, "check");
});

test("a session that finishes the day's plan too: one stamp, and Home goes home", async () => {
  const app = ippo({ grammarIndex: 6, grammarPart: 0, checks: upTo(6) });
  const { state, ui } = app;
  await app.anki.refresh({ connect: true });
  app.cards.reviewed = 10;
  app.session.start(30);
  await app.today.poll();
  app.session.finishStep("done");
  await settled();
  app.grammar.turnPage(1);
  app.session.finishStep("done");
  await settled();
  for (let i = 0; i < 3; i++) app.speaking.next();
  assert.deepEqual([ui.view, ui.last.exp, ui.last.firstToday], ["done", 30, true]);
  assert.ok(state.today.items.slice(0, 3).every((i) => i.done));
  app.navigation.go("home");
  assert.deepEqual([ui.view, state.days["2026-12-18"].sessions.length], ["home", 1]);
});

test("a plan finished in a session you then stop still gets its stamp", async () => {
  const app = ippo({ grammarIndex: 6, grammarPart: 0, checks: upTo(6) });
  app.session.start(30);
  for (const id of ["anki", "read", "speak"]) app.today.did(id);
  assert.deepEqual(app.state.days, {});
  app.session.drop();
  app.navigation.go("home");
  assert.deepEqual([app.ui.view, app.state.days["2026-12-18"].sessions.length], ["done", 1]);
});

test("the clock only runs on screens where you study", () => {
  const app = ippo({ grammarIndex: 6 });
  app.navigation.go("guide");
  app.wait(60);
  app.navigation.go("roadmap");
  app.wait(60);
  app.today.notice();
  assert.deepEqual([app.state.today.elapsed, app.state.today.runningSince], [60, null]);
  app.navigation.go("guide");
  assert.ok(app.state.today.runningSince);
});

test("leaving a test halfway: it goes on where you were, also after another test", async () => {
  const app = ippo({ grammarIndex: 6, grammarPart: 0, checks: upTo(4) });
  const { state, ui, grammar } = app;
  await grammar.ask(4);
  grammar.choose(state.today.check.questions[0].right);
  grammar.next();
  const { questions } = structuredClone(state.today.check);
  app.navigation.go("roadmap");
  await grammar.ask(4);
  assert.equal(state.today.check.at, 1);
  await grammar.leaveCheck(); // "Later"
  await grammar.ask(5);
  await app.takeTest();
  await grammar.ask(4);
  assert.deepEqual([ui.view, state.today.check.at, state.today.check.questions], ["check", 1, questions]);
  grammar.next(), grammar.next();
  assert.deepEqual([state.checks[4], state.halfway], [["2026-12-18"], {}]);
});

test("back from a test: the grammar is where you left it, and the test keeps its answers", async () => {
  const app = ippo({ grammarIndex: 6, checks: upTo(6) });
  const { state, ui, grammar, navigation } = app;
  navigation.go("guide");
  grammar.openLesson(3);
  await settled();
  const place = ui.guide;
  await grammar.ask(3);
  const { check } = state.today;
  grammar.choose(0);
  grammar.reveal();
  navigation.back();
  assert.deepEqual([ui.view, ui.guide], ["guide", place]);
  await grammar.ask(3);
  assert.deepEqual([ui.view, state.today.check === check, check.shown], ["check", true, true]);
  navigation.go("guide");
  assert.equal(ui.guide.lesson, 6); // from the menu it's the bookmark again
});
