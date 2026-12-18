import test from "node:test";
import assert from "node:assert/strict";
import { MILESTONES, milestonesOf, newMilestones, nextMilestone, paceOf, rememberMilestones, timeLeft } from "../../public/js/core/milestones.js";
import { CHAPTERS } from "../../public/js/core/progress.js";
import { LESSONS } from "../../public/data/guide/index.js";

const TODAY = "2026-12-29";
const passed = (n, second = "2026-12-20") => Object.fromEntries(Array.from({ length: n }, (_, i) => [i, ["2026-12-19", second]]));
const studied = (...days) => Object.fromEntries(days.map((d) => [`2026-12-${d}`, { sessions: [{ length: 10, exp: 10 }] }]));
const fresh = (more) => ({ known: 0, knownOn: {}, days: {}, checks: {}, grammarIndex: 0, chapter: 0, reached: [], ...more });

test("milestones lie between the goals of the chapters around them", () => {
  MILESTONES.forEach((list, i) => {
    for (const { kind, need, name } of list) {
      assert.ok(need > (CHAPTERS[i - 1]?.goals[kind] ?? 0), name);
      assert.ok(need < CHAPTERS[i].goals[kind], name);
    }
  });
  const all = MILESTONES.flat().map((m) => m.id);
  assert.equal(new Set(all).size, all.length);
});

test("the next milestone is the one you're closest to, then the end of the chapter", () => {
  const state = fresh({ known: 73, grammarIndex: 2, checks: passed(2) });
  assert.deepEqual([nextMilestone(state, LESSONS, TODAY).name, nextMilestone(state, LESSONS, TODAY).goals[0].now], ["Read hiragana and katakana", 2]);
  Object.assign(state, { grammarIndex: 4, checks: passed(4) });
  const { name, goals } = nextMilestone(state, LESSONS, TODAY);
  assert.deepEqual([name, goals.map((g) => [g.kind, g.need - g.now])], ["Setting out, the whole chapter", [["words", 27], ["days", 3]]]);
});

test("a lesson further on doesn't stand in for one before it", () => {
  const state = fresh({ grammarIndex: 7, checks: { 5: ["2026-12-19", "2026-12-20"] } });
  assert.equal(milestonesOf(1, state, LESSONS)[0].now, 3); // The Scripts and Kanji have no test; particles
});

test("no pace from a few days of data", () => {
  const state = fresh({ known: 80, knownOn: { "2026-12-27": 70 }, days: studied(27, 28, 29) });
  assert.deepEqual(paceOf(state, TODAY), {});
  assert.equal(timeLeft([{ kind: "words", now: 80, need: 100 }], {}), null);
});

test("the pace comes from the last weeks, and the slowest goal decides", () => {
  const days = studied(16, 17, 19, 21, 23, 26, 29); // 7 days in two weeks
  const state = fresh({ known: 90, knownOn: { "2026-10-01": 5, "2026-12-19": 70, "2026-12-29": 90 }, days, checks: passed(7) });
  const pace = paceOf(state, TODAY);
  assert.deepEqual(pace, { words: 2, days: 0.5, lessons: 0.5 });
  assert.equal(timeLeft([{ kind: "words", now: 90, need: 100 }, { kind: "days", now: 7, need: 20 }], pace), 26);
  assert.equal(timeLeft([{ kind: "words", now: 90, need: 100 }], { ...pace, words: -1 }), null);
  assert.equal(timeLeft([{ kind: "words", now: 100, need: 100 }], pace), 0);
});

test("each milestone is celebrated once, and an older save doesn't celebrate its past", () => {
  const state = fresh({ known: 60 });
  assert.deepEqual(newMilestones(state, LESSONS).map((m) => m.id), ["words-50"]);
  rememberMilestones(state, LESSONS);
  state.known = 49; // words can be forgotten
  rememberMilestones(state, LESSONS);
  state.known = 60;
  assert.deepEqual(newMilestones(state, LESSONS), []);
  assert.deepEqual(newMilestones(fresh({ known: 60, reached: null }), LESSONS), []);
});
