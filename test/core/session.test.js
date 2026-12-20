import test from "node:test";
import assert from "node:assert/strict";
import { activeStep, deservesStamp, elapsed, extraCards, isOver, newSession, restoreSession, stampSession, startClock, stepsOf, stopClock } from "../../public/js/core/session.js";

const DAY = "2026-12-18";
const state = (current) => ({ days: {}, checks: {}, known: 0, grammarIndex: 0, chapter: 0, current });

test("kana mode swaps grammar for kana", () => {
  assert.deepEqual(stepsOf(30, true).map(([id]) => id), ["anki", "kana", "speak"]);
});

test("the clock counts only while it runs", () => {
  const [anki] = newSession(60, DAY, false).steps;
  startClock(anki, 1000);
  stopClock(anki, 31_000);
  assert.equal(elapsed(anki, 99_000), 30);
  startClock(anki, 100_000);
  assert.equal(isOver(anki, 100_000 + (25 * 60 - 30) * 1000), true);
});

test("a session continues the same day, without the time the tab was closed", () => {
  const session = newSession(30, DAY, false);
  startClock(session.steps[0], 1000);
  session.lastTick = 11_000;
  session.steps[1].minutes = 99; // an older recipe
  const restored = restoreSession(session, DAY);
  assert.deepEqual([restored.steps[0].elapsed, restored.steps[0].runningSince, restored.steps[1].minutes], [10, null, 10]);
  assert.equal(restoreSession(newSession(30, DAY, false), "2026-12-19"), null);
});

test("a session from before loses a kind of step that's gone, and nothing else", () => {
  const session = newSession(60, DAY, false);
  session.steps.push({ id: "immerse", minutes: 25, status: "todo", elapsed: 0, runningSince: null });
  assert.deepEqual(restoreSession(session, DAY).steps.map((s) => s.id), ["anki", "grammar", "speak"]);
});

test("finished steps earn their minutes, skipped ones don't", () => {
  const session = newSession(30, DAY, false);
  session.steps[0].status = "done";
  session.steps[1].status = "skipped";
  assert.equal(activeStep(session).id, "speak");
  session.steps[2].status = "done";
  const s = state(session);
  const told = stampSession(s, []);
  assert.deepEqual(s.days[DAY].sessions, [{ length: 30, timed: 0, exp: 20 }]);
  assert.deepEqual([told.exp, told.firstToday, told.episode, s.current], [20, true, 1, null]);
});

test("cards past the goal earn EXP, and a later session that day doesn't count them again", () => {
  const settings = { targets: { 10: 30, 30: 60 } };
  const finish = (s, reviewed) => {
    const [anki] = s.current.steps;
    Object.assign(anki, { status: "done", cards: reviewed, extra: extraCards(s, s.current, reviewed) });
    return stampSession(s, []);
  };
  const s = { ...state(newSession(10, DAY, false)), settings };
  assert.equal(extraCards(s, s.current, 30), 0);
  const told = finish(s, 120);
  assert.deepEqual([told.cards, told.extra, told.exp], [120, 90, 10 + 23]);
  assert.deepEqual(s.days[DAY].sessions, [{ length: 10, timed: 0, exp: 33, cards: 120 }]);
  s.current = newSession(30, DAY, false);
  assert.deepEqual([extraCards(s, s.current, 120), extraCards(s, s.current, 130)], [0, 10]);
});

test("skipping everything earns no stamp", () => {
  const session = newSession(10, DAY, false);
  session.steps[0].status = "skipped";
  assert.equal(deservesStamp(session), false);
});
