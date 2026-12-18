import test from "node:test";
import assert from "node:assert/strict";
import { isEarned, newRun, newsOf, restoreRun, runOf, settleRun, swapExtra, tickOff, wake } from "../../public/js/core/today.js";

const DAY = "2026-12-18";
const lessons = [{ examples: 0, parts: 2 }, { examples: 6, parts: 3 }, { examples: 6, parts: 3 }];
const fresh = (more) => ({ days: {}, checks: {}, known: 0, grammarIndex: 0, chapter: 0, today: null, settings: { kanaMode: false }, ...more });
const ids = (run) => run.items.map((i) => i.id);
const anki = { reviewed: 0, left: 100 };

test("the minimum is cards, grammar and a sentence", () => {
  assert.deepEqual(ids(newRun(fresh(), lessons, DAY, anki)), ["anki", "read", "speak"]);
  assert.deepEqual(ids(newRun(fresh({ settings: { kanaMode: true } }), lessons, DAY, null)), ["anki", "kana", "speak"]);
  assert.deepEqual(newRun(fresh({ grammarIndex: 2 }), lessons, DAY, anki).items[1], { id: "check", lesson: 1, done: false });
});

test("asks for no more cards than there are", () => {
  assert.equal(newRun(fresh(), lessons, DAY, { reviewed: 3, left: 4 }).items[0].goal, 7);
  assert.deepEqual(ids(newRun(fresh(), lessons, DAY, { reviewed: 0, left: 0 })), ["read", "speak"]);
});

test("after a session's stamp there's no minimum, only more", () => {
  const state = fresh({ days: { [DAY]: { sessions: [{ length: 30, exp: 30 }] } } });
  const run = newRun(state, lessons, DAY, anki);
  settleRun(state, run, lessons, anki, 0);
  assert.deepEqual(run.items, [{ id: "anki", goal: 10, done: false, extra: true }]);
  const later = newRun(state, lessons, DAY, anki);
  settleRun(state, later, lessons, { reviewed: 55, left: 94 }, 0);
  assert.equal(later.items[0].goal, 65); // ten more, not the ten long done
  assert.equal(state.days[DAY].sessions.length, 1);
});

test("something else: an extra makes way, the plan doesn't", () => {
  const state = fresh();
  const run = newRun(state, lessons, DAY, anki);
  swapExtra(run, state, lessons, anki);
  assert.deepEqual(ids(run), ["anki", "read", "speak"]);
  for (const id of ["read", "speak"]) tickOff(run, id);
  settleRun(state, run, lessons, { reviewed: 12, left: 88 }, 0);
  assert.equal(run.items.at(-1).id, "anki");
  swapExtra(run, state, lessons, { reviewed: 12, left: 88 });
  assert.deepEqual([ids(run).length, run.items.at(-1).id], [4, "read"]);
});

test("passing a test is the day's grammar, also when reading was planned", () => {
  const run = newRun(fresh(), lessons, DAY, anki);
  tickOff(run, "check", { lesson: 1 });
  assert.deepEqual(run.items[1], { id: "check", lesson: 1, done: true });
});

test("time alone earns nothing", () => {
  const run = newRun(fresh(), lessons, DAY, anki);
  run.elapsed = 3600;
  assert.equal(isEarned(run, 0), false);
  tickOff(run, "read");
  assert.equal(isEarned(run, 0), true);
});

test("the clock leaves out the time you were gone", () => {
  const run = newRun(fresh(), lessons, DAY, anki);
  wake(run, 1_000);
  wake(run, 61_000);
  wake(run, 61_000 + 8 * 3600_000);
  assert.equal(run.elapsed, 60 + 300);
});

test("the finish screen comes with the stamp, then only with a new level", () => {
  const state = fresh();
  const run = newRun(state, lessons, DAY, null);
  const study = (minutes) => {
    run.elapsed = minutes * 60;
    run.did = true;
    settleRun(state, run, lessons, null, 0);
    return newsOf(state, run, lessons);
  };
  assert.deepEqual([study(12).exp, study(12), study(20)], [12, null, null]);
  const up = study(41);
  assert.deepEqual([up.exp, up.to.level, state.days[DAY].sessions.length], [29, 2, 1]);
});

test("after a session, only the extra minutes are added", () => {
  const state = fresh({ days: { [DAY]: { sessions: [{ length: 30, exp: 30 }] } } });
  const run = newRun(state, lessons, DAY, null);
  tickOff(run, "read");
  settleRun(state, run, lessons, null, 0);
  assert.equal(state.days[DAY].sessions.length, 1);
  run.elapsed = 12 * 60;
  settleRun(state, run, lessons, null, 0);
  assert.equal(state.days[DAY].sessions[1].exp, 12);
});

test("a list lasts for its day", () => {
  const run = { ...newRun(fresh(), lessons, DAY, null), elapsed: 0, runningSince: 1000, lastTick: 31_000 };
  assert.equal(restoreRun(structuredClone(run), "2026-12-19"), null);
  const restored = restoreRun(run, DAY);
  assert.deepEqual([restored.elapsed, restored.runningSince], [30, null]);
  assert.deepEqual([runOf({ today: run }, DAY), runOf({ today: run }, "2026-12-19")], [run, null]);
});
