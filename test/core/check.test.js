import test from "node:test";
import assert from "node:assert/strict";
import { answerCheck, newCheck, recordCheck } from "../../public/js/core/check.js";

const lessons = [{ examples: 5 }];
const run = (state, date, answers) => {
  const check = newCheck(0, ["a", "b", "c", "d", "e"]);
  for (const gotIt of answers) answerCheck(check, gotIt);
  return recordCheck(state, check, date, lessons);
};

test("asks three questions, then stops", () => {
  const check = newCheck(0, ["a", "b", "c", "d", "e"]);
  assert.equal(new Set(check.questions).size, 3);
  assert.deepEqual([answerCheck(check, true), answerCheck(check, true), answerCheck(check, true)], [true, true, false]);
});

test("two good days make a lesson learned, and a miss doesn't count", () => {
  const state = { grammarIndex: 1, checks: {} };
  assert.equal(run(state, "2026-12-18", [true, false, true]), false);
  assert.deepEqual(state.checks, {});
  assert.equal(run(state, "2026-12-18", [true, true, true]), false);
  assert.equal(run(state, "2026-12-18", [true, true, true]), false); // the same day again
  assert.equal(run(state, "2026-12-19", [true, true, true]), true);
});
