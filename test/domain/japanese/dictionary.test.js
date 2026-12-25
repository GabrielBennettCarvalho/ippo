import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { buildDictionary, lookup as lookupIn, search as searchIn } from "../../../web/js/domain/japanese/dictionary.js";

const read = async (path) => JSON.parse(await readFile(new URL(`../../../web/data/${path}`, import.meta.url), "utf8"));
const dictionary = buildDictionary(await read("dict/words.json"), await read("guide/vocab.json"));
const lookup = (text, offset) => lookupIn(dictionary, text, offset);
const search = (query) => searchIn(dictionary, query);
const word = (text, offset = 0) => lookup(text, offset)?.entry.word;

test("finds plain words and their reading", () => {
  assert.equal(word("学生"), "学生");
  assert.equal(lookup("学生だ", 1).entry.reading, "がくせい");
});

test("undoes conjugations", () => {
  const cases = {
    食べる: "食べる", 食べた: "食べる", 食べない: "食べる", 食べなかった: "食べる", 食べます: "食べる",
    食べたくない: "食べる", 食べている: "食べる", 食べられる: "食べる", 食べさせられた: "食べる",
    飲んだ: "飲む", 飲んで: "飲む", 飲まない: "飲む", 買った: "買う", 待って: "待つ", 話して: "話す", 泳いだ: "泳ぐ",
    書けば: "書く", 読もう: "読む", 読める: "読む", 行った: "行く", 行けなかった: "行く", 来なかった: "来る", 来ました: "来る",
    高くない: "高い", 高かった: "高い", 忙しくて: "忙しい", 見てください: "見る",
  };
  for (const [text, expected] of Object.entries(cases)) assert.equal(word(text), expected, text);
});

test("finds the whole word from any character in it", () => {
  for (let i = 0; i < 6; i++) assert.equal(word("食べなかった", i), "食べる", `position ${i}`);
  assert.equal(word("私は学生だ", 3), "学生");
});

test("explains particles as particles, not as rare nouns", () => {
  const r = lookup("私は学生だ", 1);
  assert.equal(r.entry.word, "は");
  assert.match(r.entry.kind, /particle/);
});

test("doesn't take a particle and the next word for one word", () => {
  const cases = [
    ["猫はいる", "は", "いる"], ["猫はいない", "は", "いる"], ["友達になった", "に", "なる"], ["部屋にくる", "に", "来る"],
    ["ボブもする", "も", "する"], ["今日はいい天気", "は", "いい"],
  ];
  for (const [text, particle, next] of cases) {
    const at = text.search(/(?<=[^ぁ-ん])[はにもが]/);
    assert.equal(word(text, at), particle, text);
    assert.equal(word(text, at + 1), next, text);
  }
  assert.match(lookup("猫はいる", 2).entry.meanings[0], /exist/); // not 要る, to need
});

test("keeps words that only look like a particle and another word", () => {
  const cases = [["はいる", 1, "入る"], ["図書館には", 3, "には"], ["日本ではちょっと", 2, "では"], ["優しいところも", 3, "ところ"], ["子犬はとても好き", 3, "とても"]];
  for (const [text, at, expected] of cases) assert.equal(word(text, at), expected, text);
});

test("reads words the way the guide teaches them", () => {
  assert.equal(lookup("彼は", 0).entry.reading, "かれ");
  assert.equal(word("今日は忙しい"), "今日");
  assert.equal(lookup("田中さん", 0).entry.reading, "たなか");
});

test("ignores text that isn't Japanese", () => {
  assert.equal(lookup("hello", 1), null);
  assert.equal(lookup("「は」", 0), null);
});

test("searches in both languages", () => {
  assert.equal(search("eat")[0].word, "食べる");
  assert.equal(search("たべる")[0].word, "食べる");
  assert.equal(search("friend")[0].word, "友達");
});

test("searches in romaji, however the long vowels are typed", () => {
  for (const query of ["taberu", "Taberu"]) assert.equal(search(query)[0].word, "食べる");
  assert.ok(search("tabe").slice(0, 3).some((e) => e.word === "食べる")); // half typed
  for (const query of ["toukyou", "tokyo", "tōkyō"]) assert.ok(search(query).some((e) => e.reading === "とうきょう"), query);
  assert.ok(["neko", "mizu", "tomodachi"].every((q, i) => search(q)[0].word === ["猫", "水", "友達"][i]));
});

test("finds an English word in the form you type it", () => {
  const cases = { ate: "食べる", eating: "食べる", "to eat": "食べる", "the fish": "魚", friends: "友達", studied: "勉強" };
  for (const [query, expected] of Object.entries(cases)) assert.equal(search(query)[0].word, expected, query);
  assert.ok(search("likes").slice(0, 3).some((e) => e.word === "好き"));
  assert.deepEqual(search("Bob likes fish"), []); // words, not sentences
});

test("finds an English word that's half typed", () => {
  for (const query of ["rest", "resta", "restaur", "restaurant"]) assert.ok(search(query).some((e) => e.word === "レストラン"), query);
  assert.equal(search("restaur")[0].word, "レストラン");
  assert.equal(search("tomorr")[0].word, "明日");
});
