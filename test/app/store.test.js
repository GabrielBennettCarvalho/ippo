import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../../web/js/app/store.js";

const memory = (saved) => ({
  saved,
  read() {
    return structuredClone(this.saved);
  },
  write(state) {
    this.saved = structuredClone(state);
  },
});
const now = () => new Date(2026, 11, 18);
const turn = () => new Promise((resolve) => setTimeout(resolve));

test("an older save keeps what it had and gains what it lacked", () => {
  const old = { settings: { deck: "Kaishi", targets: { 10: 25 } }, grammarIndex: 6, days: { "2026-12-16": { sessions: [{ length: 30 }] } } };
  const { state } = createStore(memory(old), now);
  assert.deepEqual([state.grammarIndex, state.days, state.settings.deck], [6, old.days, "Kaishi"]);
  assert.deepEqual([state.settings.targets, state.settings.romaji, state.checks, state.missed], [{ 10: 25, 30: 60, 60: 100 }, true, {}, {}]);
});

test("milestones: a new start celebrates all of them, an older save only what's to come", () => {
  assert.deepEqual(createStore(memory({}), now).state.reached, []);
  assert.equal(createStore(memory({ days: { "2026-12-16": { sessions: [{ length: 30 }] } } }), now).state.reached, null);
});

test("every change is saved, and several in one turn are drawn once", async () => {
  const storage = memory({});
  const store = createStore(storage, now);
  let drawings = 0;
  store.subscribe(() => drawings++);
  store.update(() => (store.state.known = 1));
  store.update(() => (store.state.known = 2));
  store.record(() => (store.state.lookedUp = true));
  await turn();
  assert.deepEqual([storage.saved.known, storage.saved.lookedUp, drawings], [2, true, 1]);
});

test("knows today's date as it's saved", () => {
  assert.equal(createStore(memory({}), now).date(), "2026-12-18");
});

test("picks up what another tab saved", () => {
  const storage = memory({});
  const store = createStore(storage, now);
  storage.saved = { ...storage.saved, known: 42 };
  store.reload();
  assert.equal(store.state.known, 42);
});

test("a test left halfway yesterday is still there, and so are words saved by an older version", () => {
  const check = { lesson: 6, questions: [{ ask: "a", answer: "b" }, { ask: "c", answer: "d" }], at: 1, shown: false, picked: null, missed: [] };
  const { state } = createStore(memory({ today: { date: "2026-12-17", items: [], check }, saved: [{ word: "猫" }] }), now);
  assert.deepEqual([state.today, state.halfway[6].at, state.saved], [null, 1, [{ word: "猫" }]]);
});
