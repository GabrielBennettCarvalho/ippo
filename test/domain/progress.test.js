import test from "node:test";
import assert from "node:assert/strict";
import { CHAPTERS, chaptersCleared, goalsOf, lessonStatus, lessonsToCheck, testsAhead, levelFor, placeOnRoad, totalExp } from "../../web/js/domain/progress.js";
import { LESSONS } from "../../web/data/guide/index.js";

test("levels start at 1 and each takes longer than the last", () => {
  assert.deepEqual(levelFor(0), { level: 1, into: 0, need: 40 });
  assert.deepEqual(levelFor(39), { level: 1, into: 39, need: 40 });
  assert.deepEqual(levelFor(40), { level: 2, into: 0, need: 60 });
  assert.deepEqual(levelFor(100), { level: 3, into: 0, need: 80 });
});

test("a chapter needs all of its goals", () => {
  assert.equal(chaptersCleared({ words: 158, lessons: 0, days: 9 }), 0);
  assert.equal(chaptersCleared({ words: 158, lessons: 4, days: 3 }), 1);
  assert.equal(chaptersCleared({ words: 9999, lessons: 56, days: 999 }), CHAPTERS.length);
});

test("progress never shows more than the goal", () => {
  assert.deepEqual(goalsOf(0, { words: 158 })[0], { kind: "words", name: "words you know well", now: 100, need: 100, done: true });
});

test("older sessions without EXP still count", () => {
  assert.equal(totalExp({ a: { sessions: [{ length: 30 }, { length: 60, exp: 35 }] } }), 65);
});

test("chapter goals line up with where the guide's sections end", () => {
  const endOf = (name) => LESSONS.findLastIndex((l) => l.chapter === name) + 1;
  assert.deepEqual(
    CHAPTERS.map((c) => c.goals.lessons),
    ["Writing system", "Basic grammar", "Essential grammar", "Special expressions", "Advanced topics"].map(endOf),
  );
});

test("a lesson is learned after its questions go well on two days", () => {
  const lesson = { examples: 6 };
  assert.equal(lessonStatus(lesson, false), "new");
  assert.equal(lessonStatus(lesson, true), "read");
  assert.equal(lessonStatus(lesson, false, ["2026-12-18"]), "passed"); // tested without reading it
  assert.equal(lessonStatus(lesson, true, ["2026-12-18"]), "passed");
  assert.equal(lessonStatus(lesson, true, ["2026-12-18", "2026-12-19"]), "learned");
  assert.equal(lessonStatus({ examples: 0 }, true), "learned"); // nothing to ask
  assert.equal(lessonStatus({ examples: 0, title: "Hiragana" }, true), "read");
});

test("asks again on another day, not the day it went well", () => {
  const lessons = [{ examples: 0 }, { examples: 6 }, { examples: 6 }, { examples: 6 }];
  const state = { grammarIndex: 3, checks: { 1: ["2026-12-18"] } };
  assert.deepEqual(lessonsToCheck(state, lessons, "2026-12-18"), [2]);
  assert.deepEqual(lessonsToCheck(state, lessons, "2026-12-19"), [1, 2]);
});

test("a test that went wrong comes back the next day, also for a learned lesson", () => {
  const lessons = [{ examples: 6 }, { examples: 6 }, { examples: 6 }];
  const missed = { on: "2026-12-18", asks: ["It's a cat."] };
  const state = { grammarIndex: 2, checks: { 0: ["2026-12-16", "2026-12-17"] }, missed: { 0: missed, 1: missed, 2: missed } };
  assert.deepEqual(lessonsToCheck(state, lessons, "2026-12-18"), []);
  assert.deepEqual(lessonsToCheck(state, lessons, "2026-12-19"), [1, 0]); // still to be learned first; the last isn't read yet
  assert.deepEqual(lessonsToCheck({ ...state, already: [0] }, lessons, "2026-12-19"), [1]);
});

test("a learned lesson comes round again after a week, and a month after that", () => {
  const isDue = (passed, today) => lessonsToCheck({ grammarIndex: 1, checks: { 0: passed } }, [{ examples: 6 }], today).length === 1;
  const learned = ["2026-11-01", "2026-11-03"];
  assert.deepEqual([isDue(learned, "2026-11-09"), isDue(learned, "2026-11-10"), isDue(learned, "2026-11-25")], [false, true, true]);
  const early = [...learned, "2026-11-05"]; // taken from the Tests screen
  assert.deepEqual([isDue(early, "2026-11-09"), isDue(early, "2026-11-10")], [false, true]);
  const week = [...early, "2026-11-12"];
  assert.deepEqual([isDue(week, "2026-12-11"), isDue(week, "2026-12-12")], [false, true]);
  assert.equal(isDue([...week, "2026-12-12"], "2027-12-12"), false); // that was the last
  assert.deepEqual(lessonsToCheck({ grammarIndex: 1, checks: {} }, [{ examples: 0 }], "2026-12-18"), []); // nothing to ask
});

test("a chapter is behind you, the one you're in, or ahead", () => {
  assert.deepEqual([0, 1, 2].map((chapter) => placeOnRoad(chapter, 1)), ["past", "now", "ahead"]);
});

test("knows when each test comes back", () => {
  const lessons = Array(4).fill({ examples: 6 });
  const state = { grammarIndex: 3, checks: { 0: ["2026-12-17", "2026-12-18"], 1: ["2026-12-18"] } };
  assert.deepEqual(testsAhead(state, lessons, "2026-12-18"), [{ lesson: 1, days: 1 }, { lesson: 0, days: 7 }]); // 2 is due today, 3 isn't read
});
