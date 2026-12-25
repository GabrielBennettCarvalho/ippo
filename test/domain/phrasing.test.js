import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { LESSONS } from "../../web/data/guide/index.js";
import { predicate } from "../../web/js/domain/japanese/predicate.js";
import { withoutTags } from "../../web/js/domain/markup.js";
import { nearSentences, TAUGHT } from "../../web/js/domain/phrasing.js";

const sentencesOf = (number) =>
  JSON.parse(readFileSync(new URL(`../../web/data/guide/${String(number).padStart(2, "0")}.json`, import.meta.url))).examples
    .map(([ja, en]) => [withoutTags(ja), en]);
const near = (ja, en, lesson) => nearSentences(ja, en, sentencesOf(lesson).map(([other]) => other), lesson);

test("the end of a sentence in the four ways", () => {
  const four = (text) => [[false, false], [false, true], [true, false], [true, true]].map((way) => predicate(text)?.say(...way));
  assert.deepEqual(four("家に帰った。"), ["家に帰る。", "家に帰らない。", "家に帰った。", "家に帰らなかった。"]);
  assert.deepEqual(four("日本に行かない。"), ["日本に行く。", "日本に行かない。", "日本に行った。", "日本に行かなかった。"]);
  assert.deepEqual(four("ジュースを飲んだ。"), ["ジュースを飲む。", "ジュースを飲まない。", "ジュースを飲んだ。", "ジュースを飲まなかった。"]);
  assert.deepEqual(four("天気がいいね。"), ["天気がいいね。", "天気がよくないね。", "天気がよかったね。", "天気がよくなかったね。"]);
  assert.deepEqual(four("映画を見ました。"), ["映画を見ます。", "映画を見ません。", "映画を見ました。", "映画を見ませんでした。"]);
  assert.deepEqual(four("お金がない。"), ["お金がある。", "お金がない。", "お金があった。", "お金がなかった。"]);
  assert.deepEqual(four("友達は親切。"), ["友達は親切。", "友達は親切じゃない。", "友達は親切だった。", "友達は親切じゃなかった。"]);
  assert.deepEqual(four("授業に行くんだ。"), ["授業に行くんだ。", "授業に行かないんだ。", "授業に行ったんだ。", "授業に行かなかったんだ。"]);
});

test("an ending it doesn't know is left alone", () => {
  for (const text of ["忙しいみたい。", "学生は誰？", "ジムの。", "図書館には？", "それをください。"]) assert.equal(predicate(text), null, text);
});

test("the same somebody with another particle or doing something else", () => {
  const [, particles, others] = near("ボブもする。", "Bob also do.", 7);
  assert.deepEqual(particles, ["ボブはする。"]);
  assert.ok(others.includes("ボブも食べる。"));
  assert.ok(others.every((s) => s.startsWith("ボブも")));
});

test("a particle only changes where the English tells them apart", () => {
  assert.deepEqual(near("お金がある。", "There is money.", 7)[1], ["お金もある。"]); // お金はある is also "there is money"
  assert.deepEqual(near("ジムが来る。", "Jim is the one that comes.", 7)[1], ["ジムも来る。", "ジムは来る。"]);
  assert.deepEqual(near("誰が学生？", "Who is the one that is student?", 5)[1], []);
});

test("nothing comes up before the lesson that teaches it", () => {
  assert.deepEqual(near("ボブもする。", "Bob also do.", TAUGHT.verbs)[0], []);
  assert.deepEqual(near("アリスは食べない。", "As for Alice, does not eat.", TAUGHT.negativeVerbs)[0], ["アリスは食べる。"]);
  assert.equal(near("アリスは食べなかった。", "As for Alice, did not eat.", TAUGHT.pastVerbs)[0].length, 3);
  const titles = { particles: "Introduction to Particles", verbs: "Verb Basics", negativeVerbs: "Negative Verbs", pastVerbs: "Past Tense", verbParticles: "Particles used with verbs" };
  for (const [what, title] of Object.entries(titles)) assert.equal(LESSONS[TAUGHT[what]].title, title);
});

test("a question stays without “not”, since both ask the same", () => {
  assert.deepEqual(near("学校に行った？", "(Did you) go to school?", 10)[0].filter((s) => /ない|なかった/.test(s)), []);
});
