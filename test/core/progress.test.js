import test from "node:test";
import assert from "node:assert/strict";
import { CHAPTERS, chaptersCleared, goalsOf, lessonStatus, lessonsToCheck, levelFor, totalExp } from "../../public/js/core/progress.js";
import { LESSONS } from "../../public/data/guide/index.js";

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
  const checks = { 1: ["2026-12-18"] };
  assert.deepEqual(lessonsToCheck(lessons, 3, checks, "2026-12-18"), [2]);
  assert.deepEqual(lessonsToCheck(lessons, 3, checks, "2026-12-19"), [1, 2]);
});
