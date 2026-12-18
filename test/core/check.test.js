import test from "node:test";
import assert from "node:assert/strict";
import { choose, isOver, newCheck, nextQuestion, recordCheck, withoutOldCheck } from "../../public/js/core/check.js";
import { choices } from "../../public/js/core/choices.js";
import { kanaSound } from "../../public/js/core/japanese/romaji.js";

const lesson = { title: "Adjectives", examples: 5 };
const examples = [["猫だ。", "Is cat."], ["犬だ。", "Is dog."], ["魚だ。", "Is fish."], ["人だ。", "Is person."], ["ねこだ。", "Is cat."]];
const pass = (state, date, wrong = 0) => {
  const check = newCheck(0, lesson, examples);
  for (const q of check.questions) {
    choose(check, wrong-- > 0 ? (q.right + 1) % q.options.length : q.right);
    nextQuestion(check);
  }
  assert.ok(isOver(check));
  return recordCheck(state, check, date, [lesson]);
};

test("the first time you pick from three, after that you say it", () => {
  const { questions } = newCheck(0, lesson, examples);
  assert.equal(questions.length, 3);
  for (const { ask, options, right } of questions) {
    assert.equal(options.length, 3);
    assert.ok(examples.some(([ja, en]) => ja === options[right] && en === ask));
    // Another sentence that means the same would be a second right answer.
    assert.equal(options.filter((o) => examples.some(([ja, en]) => ja === o && en === ask)).length, 1);
  }
  assert.ok(newCheck(0, lesson, examples, ["2026-12-17"]).questions.every((q) => q.answer && !q.options));
});

test("the kana lessons ask for sounds", () => {
  for (const title of ["Hiragana", "Katakana"]) {
    const { questions } = newCheck(1, { title, examples: 0 }, []);
    assert.equal(questions.length, 8);
    for (const { ask, options, right } of questions) assert.equal(options[right], kanaSound(ask));
  }
  assert.deepEqual(["は", "ヌ", "ん"].map(kanaSound), ["ha", "nu", "n"]);
});

test("two good days make a lesson learned, and a miss doesn't count", () => {
  const state = { grammarIndex: 1, checks: {} };
  assert.equal(pass(state, "2026-12-18", 1), false);
  assert.deepEqual(state.checks, {});
  assert.equal(pass(state, "2026-12-18"), false);
  assert.equal(pass(state, "2026-12-18"), false); // the same day again
  assert.equal(pass(state, "2026-12-19"), true);
});

test("a second click doesn't change the answer", () => {
  const check = newCheck(0, lesson, examples);
  const { right } = check.questions[0];
  choose(check, right);
  choose(check, (right + 1) % 3);
  assert.deepEqual([check.picked, check.missed], [right, 0]);
});

test("choices never hold the answer twice", () => {
  const { options, right } = choices("a", ["a", "a", "b", "c", "c", "d"]);
  assert.deepEqual([options.length, new Set(options).size, options[right]], [3, 3, "a"]);
  assert.equal(choices("a", ["a"]).options.length, 1);
});

test("a test begun with an older version is dropped", () => {
  assert.equal(withoutOldCheck({ check: { questions: [["猫だ。", "It's a cat."]] } }).check, null);
});
