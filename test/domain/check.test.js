import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LESSONS } from "../../web/data/guide/index.js";
import { choose, halfwayLessons, isOver, missedQuestions, newCheck, nextQuestion, questionCount, recordCheck, setAside, withoutOldCheck } from "../../web/js/domain/check.js";
import { choices } from "../../web/js/domain/choices.js";
import { kanaSound } from "../../web/js/domain/japanese/romaji.js";

const lesson = { title: "Adjectives", examples: 5 };
const examples = [["猫だ。", "Is cat."], ["犬だ。", "Is dog."], ["魚だ。", "Is fish."], ["人だ。", "Is person."], ["ねこだ。", "Is cat."]];
const DAY = "2026-12-18";
const fresh = (more) => ({ grammarIndex: 1, checks: {}, missed: {}, ...more });
/** Takes a test with this many wrong answers, and returns it. */
const take = (state, date, wrong = 0) => {
  const check = newCheck(0, lesson, examples, state, date);
  for (const q of check.questions) {
    const good = wrong-- <= 0;
    if (q.options) choose(check, good ? q.right : (q.right + 1) % q.options.length);
    nextQuestion(check, q.options ? true : good);
  }
  assert.ok(isOver(check));
  return { check, learned: recordCheck(state, check, date, [lesson]) };
};
const pass = (...about) => take(...about).learned;

test("until you pass once you pick from three, after that you say it", () => {
  const { questions } = newCheck(0, lesson, examples, fresh(), DAY);
  assert.equal(questions.length, 3);
  for (const { ask, options, right } of questions) {
    assert.equal(options.length, 3);
    assert.ok(examples.some(([ja, en]) => ja === options[right] && en === ask));
    // Another sentence that means the same would be a second right answer.
    assert.equal(options.filter((o) => examples.some(([ja, en]) => ja === o && en === ask)).length, 1);
  }
  const say = newCheck(0, lesson, examples, fresh({ checks: { 0: ["2026-12-17"] } }), DAY).questions;
  assert.equal(say.length, 3);
  assert.ok(say.every((q) => q.answer && !q.options));
});

test("knowing one word isn't enough to pick: the wrong answers have it too", () => {
  const { examples } = JSON.parse(readFileSync(new URL("../../web/data/guide/07.json", import.meta.url)));
  for (let i = 0; i < 20; i++) {
    const state = fresh({ missed: { 7: { asks: ["Bob also do."] } } });
    const { options } = newCheck(7, LESSONS[7], examples, state, DAY).questions.find((q) => q.ask === "Bob also do.");
    assert.ok(options.every((o) => o.startsWith("ボブ")), options.join(" "));
    assert.ok(options.includes("ボブはする。"));
  }
});

test("every question in the guide has three different answers, and only one with that meaning", () => {
  for (const [number, { title }] of LESSONS.entries()) {
    const { examples } = JSON.parse(readFileSync(new URL(`../../web/data/guide/${String(number).padStart(2, "0")}.json`, import.meta.url)));
    if (examples.length < 3) continue;
    const plain = (html) => html.replace(/<[^>]+>/g, "");
    for (const [ja, en] of examples) {
      const state = fresh({ missed: { [number]: { asks: [en] } } });
      const question = newCheck(number, LESSONS[number], examples, state, DAY).questions.find((q) => q.ask === en && q.options[q.right] === plain(ja));
      if (!question) continue; // another one asks the same
      const { options, right } = question;
      assert.equal(new Set(options).size, 3, `${title}: ${options}`);
      const alsoRight = examples.filter(([, other]) => other === en).map(([other]) => plain(other));
      assert.deepEqual(options.filter((o, i) => i !== right && alsoRight.includes(o)), [], title);
    }
  }
});

test("a reply comes with what it answers, picked or said", () => {
  const before = [["アリスは学生？", "Is Alice student?"]];
  const replies = [["うん、学生。", "Yeah, I am.", before], ["人だ。", "Is person."], ["猫だ。", "Is cat."]];
  for (const checks of [{}, { 0: ["2026-12-17"] }])
    for (const { ask, before: shown } of newCheck(0, lesson, replies, fresh({ checks }), DAY).questions)
      assert.deepEqual(shown, ask === "Yeah, I am." ? before : undefined);
});

test("every reply in the guide that starts with yes or no has the line before it", async () => {
  for (const [i, { title }] of LESSONS.entries()) {
    const { examples } = JSON.parse(readFileSync(new URL(`../../web/data/guide/${String(i).padStart(2, "0")}.json`, import.meta.url)));
    assert.equal(examples.length, LESSONS[i].examples, title);
    for (const [ja, en, before] of examples) if (/^(うん|ううん)、/.test(ja)) assert.ok(before?.length, `${title}: ${en}`);
  }
});

test("the kana lessons ask for sounds", () => {
  for (const title of ["Hiragana", "Katakana"]) {
    const { questions } = newCheck(1, { title, examples: 0 }, [], fresh(), DAY);
    assert.equal(questions.length, 8);
    for (const { ask, options, right } of questions) assert.equal(options[right], kanaSound(ask));
  }
  assert.deepEqual(["は", "ヌ", "ん"].map(kanaSound), ["ha", "nu", "n"]);
});

test("two good days make a lesson learned, and a miss doesn't count", () => {
  const state = fresh();
  assert.equal(pass(state, "2026-12-17", 1), false);
  assert.deepEqual([state.checks, state.missed[0].on, state.missed[0].asks.length], [{}, "2026-12-17", 1]);
  assert.equal(pass(state, "2026-12-18"), false);
  assert.deepEqual([state.checks, state.missed], [{ 0: ["2026-12-18"] }, {}]);
  assert.equal(pass(state, "2026-12-19"), true);
  assert.equal(pass(state, "2026-12-26"), false); // learned already, so it's not news
  assert.equal(state.checks[0].length, 3);
});

test("only the first test of the day counts, the rest is practice", () => {
  const state = fresh();
  assert.equal(take(state, DAY, 1).check.practice, false);
  const after = structuredClone(state);
  assert.equal(take(state, DAY).check.practice, true);
  assert.deepEqual(state, after);
  take(state, "2026-12-19");
  take(state, "2026-12-19", 2); // practice after a pass doesn't spoil it
  assert.deepEqual([state.checks, state.missed], [{ 0: ["2026-12-19"] }, {}]);
});

test("what you missed is asked again the next time", () => {
  const many = Array.from({ length: 40 }, (_, i) => [`${i}だ。`, `Is ${i}.`]);
  const asks = ["Is 7.", "Is 23."];
  for (const checks of [{}, { 0: ["2026-12-16"] }]) {
    const { questions } = newCheck(0, lesson, many, fresh({ checks, missed: { 0: { on: "2026-12-17", asks } } }), DAY);
    assert.ok(asks.every((ask) => questions.some((q) => q.ask === ask)));
  }
  const kana = newCheck(0, { title: "Hiragana", examples: 0 }, [], fresh({ missed: { 0: { on: "2026-12-17", asks: ["ぬ"] } } }), DAY);
  assert.ok(kana.questions.some((q) => q.ask === "ぬ"));
});

test("after a test you can see which questions went wrong, and what you picked", () => {
  const picking = take(fresh(), DAY, 2).check;
  assert.deepEqual(missedQuestions(picking), picking.questions.slice(0, 2));
  for (const { picked, right } of missedQuestions(picking)) assert.equal(picked, (right + 1) % 3);
  const saying = take(fresh({ checks: { 0: ["2026-12-17"] } }), DAY, 1).check;
  assert.deepEqual(missedQuestions(saying), saying.questions.slice(0, 1));
  assert.deepEqual(missedQuestions(take(fresh(), DAY).check), []);
});

test("what you missed is kept until you pass, and practice leaves it alone", () => {
  const state = fresh();
  const { check } = take(state, DAY, 2);
  assert.deepEqual(state.missed[0].questions, check.questions.slice(0, 2));
  take(state, DAY, 1); // practice
  assert.equal(state.missed[0].questions.length, 2);
  take(state, "2026-12-19");
  assert.equal(state.missed[0], undefined);
});

test("only the one you missed is shown when two questions ask the same", () => {
  const check = { questions: [{ ask: "Is cat.", answer: "猫だ。" }, { ask: "Is cat.", answer: "ねこだ。" }], at: 0, missed: [] };
  nextQuestion(check, true);
  nextQuestion(check, false);
  assert.deepEqual(missedQuestions(check).map((q) => q.answer), ["ねこだ。"]);
});

test("a test begun before misses were marked still shows them", () => {
  const questions = [{ ask: "Is cat.", options: ["猫だ。", "犬だ。"], right: 0 }, { ask: "Is dog.", answer: "犬だ。" }];
  assert.deepEqual(missedQuestions({ questions, missed: ["Is cat."] }), [questions[0]]);
});

test("a second click doesn't change the answer", () => {
  const check = newCheck(0, lesson, examples, fresh(), DAY);
  const { right } = check.questions[0];
  choose(check, right);
  choose(check, (right + 1) % 3);
  assert.deepEqual([check.picked, check.missed], [right, []]);
});

test("choices never hold the answer twice", () => {
  const { options, right } = choices("a", ["a", "a", "b", "c", "c", "d"]);
  assert.deepEqual([options.length, new Set(options).size, options[right]], [3, 3, "a"]);
  assert.equal(choices("a", ["a"]).options.length, 1);
});

test("a test begun with an older version is dropped", () => {
  assert.equal(withoutOldCheck({ check: { questions: [["猫だ。", "It's a cat."]] } }).check, null);
  const counted = { questions: [{ ask: "It's a cat.", answer: "猫だ。" }], at: 0, missed: 1 }; // the one after only counted misses
  assert.equal(withoutOldCheck({ check: counted }).check.missed.length, 1);
});

test("a test asks about every part of its lesson, and longer lessons ask more", () => {
  const from = (...counts) => counts.flatMap((n, part) => Array.from({ length: n }, (_, i) => [`${part}と${i}だ。`, `Is ${part}, ${i}.`, null, part]));
  assert.deepEqual([from(6), from(4, 4), from(14, 7, 2), from(3, 3, 9, 2, 6, 4, 5, 5)].map(questionCount), [3, 4, 6, 8]);
  for (const checks of [{}, { 0: ["2026-12-17"] }]) {
    const { questions } = newCheck(0, lesson, from(14, 7, 2), fresh({ checks }), DAY);
    const parts = questions.map((q) => q.ask.match(/\d+/)[0]).sort();
    assert.deepEqual(parts, ["0", "0", "1", "1", "2", "2"]);
  }
});

test("a test is only kept once something was answered, and until it's finished", () => {
  const state = fresh({ halfway: {}, today: null });
  const check = newCheck(0, lesson, examples, state, DAY);
  setAside(state, check);
  assert.deepEqual(halfwayLessons(state), []);
  choose(check, check.questions[0].right);
  assert.deepEqual(halfwayLessons({ ...state, today: { check } }), [0]);
  setAside(state, check);
  assert.deepEqual(halfwayLessons(state), [0]);
  recordCheck(state, check, DAY, [lesson]);
  assert.deepEqual(halfwayLessons(state), []);
});
