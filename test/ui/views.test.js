// Draws every screen and every step once, which finds a missing import or a value that isn't there.
import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../../web/js/app/store.js";
import { dateKey, newSession, STEPS } from "../../web/js/domain/session.js";
import { isJapanese } from "../../web/js/domain/japanese/text.js";
import { CHAPTERS } from "../../web/js/domain/progress.js";
import { newRun } from "../../web/js/domain/today.js";
import { LESSONS } from "../../web/data/guide/index.js";
import { checkView } from "../../web/js/ui/views/check.js";
import { doneView } from "../../web/js/ui/views/done.js";
import { guideView } from "../../web/js/ui/views/guide.js";
import { homeView } from "../../web/js/ui/views/home.js";
import { missedView } from "../../web/js/ui/views/missed.js";
import { roadmapView } from "../../web/js/ui/views/roadmap.js";
import { sessionView } from "../../web/js/ui/views/session.js";
import { settingsView } from "../../web/js/ui/views/settings.js";
import { speakView } from "../../web/js/ui/views/speak.js";
import { testsView } from "../../web/js/ui/views/tests.js";
import { wordsView } from "../../web/js/ui/views/words.js";
import { optionList } from "../../web/js/ui/quiz.js";
import { STEP_BODIES } from "../../web/js/ui/steps.js";

const now = () => new Date();
const cat = { word: "猫", reading: "ねこ", meaning: "cat", meanings: ["cat"] };

function filled() {
  const store = createStore({ read: () => ({}), write() {} }, now);
  const { state, ui } = store;
  Object.assign(state, { grammarIndex: 6, current: newSession(60, dateKey(now()), false) });
  state.days["2026-12-16"] = { sessions: [{ length: 30, exp: 30 }] };
  Object.assign(ui.anki, { status: "ok", decks: ["Kaishi"], due: { review: 1, learn: 2, fresh: 3 }, reviewed: 3 });
  ui.lessons[6] = { parts: Array(4).fill({ title: "Part", words: "", html: "<p>Text</p>" }) };
  Object.assign(ui, { query: "cat", results: [cat] });
  ui.speaking = { cards: [{ ...cat, sentence: "猫だ。", target: "猫", kana: "ねこだ。", translation: "It's a cat.", audio: "a.mp3", options: ["It's a cat.", "It's a dog."], right: 0, picked: null }], at: 0, shown: true };
  const level = { level: 1, into: 0, need: 40 };
  ui.last = { exp: 60, from: level, to: { ...level, level: 2 }, clearedChapter: 0, firstToday: true, episode: 1, learned: [5], milestones: ["Ask questions"] };
  return store;
}

const views = { homeView, checkView, speakView, testsView, missedView, sessionView, doneView, roadmapView, guideView, wordsView, settingsView };
const check = (html) => {
  assert.doesNotMatch(html, /undefined|NaN|\[object/);
  // The word popup leaves buttons alone, so Japanese on one that does nothing can't be looked up.
  for (const [button] of html.matchAll(/<button[^>]*\sdisabled.*?<\/button>/gs)) assert.ok(![...button].some(isJapanese), button);
};

test("every screen draws, filled in and on the first day", () => {
  for (const view of Object.values(views)) {
    check(view(filled()));
    check(view(createStore({ read: () => ({}), write() {} }, now)));
  }
});

test("cards past the goal show as a plus: while you review, in the list and at the end", () => {
  const store = filled();
  store.ui.anki.reviewed = 160; // the goal is 100
  assert.match(sessionView(store), /\+60</);
  Object.assign(store.state.current.steps[0], { status: "done", cards: 160, extra: 60 });
  assert.match(sessionView(store), /\+60<.*160 cards/s);
  Object.assign(store.ui.last, { cards: 160, extra: 60 });
  assert.match(doneView(store), /160 Anki cards .*\+60</);
});

test("every step has something to show", () => {
  assert.deepEqual(Object.keys(STEP_BODIES).sort(), Object.keys(STEPS).sort());
  for (const body of Object.values(STEP_BODIES)) check(body(filled()));
  const asking = filled();
  const questions = [
    { ask: "It's a cat.", options: ["猫だ。", "犬だ。", "魚だ。"], right: 0 },
    { ask: "It's a cat.", answer: "猫だ。", before: [["何？", "What <is> it?"]] },
  ];
  for (const at of [0, 1, 2])
    for (const shown of [false, true])
      for (const missed of [[], ["It's a cat."]])
        for (const practice of [false, true]) {
          asking.state.current.check = { lesson: 5, questions, at, shown, picked: shown ? 1 : null, missed, practice };
          const html = STEP_BODIES.grammar(asking);
          check(html);
          assert.equal(html.includes("「何？」</span><small>What &lt;is&gt; it?"), at === 1 || (at === 2 && missed.length === 1)); // also with the ones you missed
          if (at === 2) assert.equal(/back tomorrow/.test(html), missed.length === 1 && !practice);
        }
});

test("the end of a test shows what you missed, your pick and the right answer", () => {
  const store = filled();
  const questions = [
    { ask: "It's a cat.", options: ["猫だ。", "犬だ。"], right: 0, picked: 1, wrong: true },
    { ask: "It's a <fish>.", answer: "魚だ。", wrong: true },
    { ask: "It's a bird.", answer: "鳥だ。", wrong: false },
  ];
  store.state.today = { check: { lesson: 5, questions, at: 3, shown: false, picked: null, missed: ["It's a cat.", "It's a <fish>."], practice: false } };
  const html = checkView(store);
  check(html);
  assert.match(html, /It&#39;s a cat\..*You picked.*犬だ。.*Right answer.*猫だ。.*It&#39;s a &lt;fish&gt;\..*Right answer.*魚だ。/s);
  assert.equal(html.match(/You picked/g).length, 1); // nothing was picked for the one you said
  assert.doesNotMatch(html, /鳥/);
});

test("the Tests screen leads to what you missed, unless an older version didn't keep it", () => {
  const store = filled();
  const questions = [{ ask: "It's a cat.", options: ["猫だ。", "犬だ。"], right: 0, picked: 1, wrong: true }];
  store.state.missed = { 5: { on: "2026-12-17", asks: ["It's a cat."], questions }, 6: { on: "2026-12-17", asks: ["Is fish."] } };
  const list = testsView(store);
  check(list);
  assert.deepEqual([...list.matchAll(/see-missed" data-i="(\d+)"/g)].map(([, i]) => i), ["5"]);
  store.ui.missed = 5;
  const html = missedView(store);
  check(html);
  assert.match(html, /You picked.*犬だ。.*Right answer.*猫だ。.*data-action="ask" data-i="5"/s);
});

test("options are buttons until you pick one, then text whose words can be looked up", () => {
  const q = { options: ["猫だ。", "犬だ。"], right: 0 };
  assert.equal(optionList("choose", q, null).match(/<button/g).length, 2);
  const picked = optionList("choose", q, 1); // the lookup leaves clicks on buttons alone
  assert.doesNotMatch(picked, /<button|data-action/);
  assert.match(picked, /option right">猫だ。.*option wrong">犬だ。/);
});

test("the roadmap draws with a pace to go by", () => {
  const store = filled();
  const ago = (n) => dateKey(new Date(Date.now() - n * 86_400_000));
  Object.assign(store.state, { known: 73, knownOn: { [ago(10)]: 60 }, days: { [ago(10)]: { sessions: [{ length: 10, exp: 10 }] } } });
  check(homeView(store));
  assert.match(roadmapView(store), /No estimate yet: no lesson learned/);
  store.state.checks = Object.fromEntries([1, 2].map((i) => [i, [ago(3), ago(2)]]));
  check(roadmapView(store));
  assert.match(roadmapView(store), /Done in about \d+ /);
});

test("today's list draws at every point, with and without Anki", () => {
  for (const status of ["ok", "checking", "offline", "denied"]) {
    const store = filled();
    const { state, ui } = store;
    Object.assign(ui.anki, { status });
    state.settings.deck = "Kaishi";
    state.today = { ...newRun({ ...state, days: {} }, LESSONS, dateKey(now()), null), elapsed: 60 };
    state.today.items.splice(1, 1, { id: "check", lesson: 5, done: false }, { id: "read", done: false }, { id: "kana", done: false });
    for (const item of [...state.today.items]) {
      check(homeView(store));
      Object.assign(item, item.id === "read" ? { lesson: 6, part: 0 } : {}, { done: true });
      if (item === state.today.items.at(-1)) state.today.items.push({ id: "speak", done: false, extra: true });
    }
    check(homeView(store));
    ui.speaking = { done: true };
    check(speakView(store));
    state.today.check = { lesson: 5, failed: true };
    check(checkView(store));
  }
});

test("every way of saying a sentence draws, with and without a voice, and only shows it when it should", () => {
  CHAPTERS.forEach((_, chapter) => {
    for (const audio of ["a.mp3", ""])
      for (const shown of [false, true]) {
        const store = filled();
        store.state.chapter = chapter;
        Object.assign(store.ui.speaking, { shown });
        store.ui.speaking.cards[0].audio = audio;
        const html = speakView(store);
        check(html);
        if (shown) assert.match(html, /ねこだ/);
        else if (CHAPTERS[chapter].speaking !== "swap" && audio) assert.doesNotMatch(html, /ねこだ/);
      }
  });
});
