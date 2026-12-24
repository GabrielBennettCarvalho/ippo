import test from "node:test";
import assert from "node:assert/strict";
import { ending } from "../../web/js/domain/japanese/ending.js";
import { couldMeanTheSame, nearMeanings, plainEnglish } from "../../web/js/domain/meaning.js";

test("the end of a sentence says its tense, and whether it's negative", () => {
  const says = (past, negative, ...sentences) => {
    for (const s of sentences) assert.deepEqual(ending(s), { past, negative }, s);
  };
  says(true, true, "ビルは高くなかった。", "高くなかったです。", "食べませんでしたね。");
  says(false, true, "学生じゃない。", "行かないです。", "分かりません。");
  says(true, false, "飲んだ。", "泳いだ。", "元気でした！", "行きましたか。");
  says(false, false, "行くんだ。", "学生なんです。", "きれいだ。", "忙しいです。", "人が少ない。");
  assert.equal(ending("高いビル。"), null);
});

test("a meaning comes with what it would be in another tense, and with or without not", () => {
  const near = (japanese, english, ...expected) => assert.deepEqual(nearMeanings(japanese, english), expected, english);
  near("ビルは高くなかった。", "The building was not tall.", "The building is not tall.", "The building was tall.", "The building is tall.");
  near("彼は本が好きではない。", "He does not like books.", "He did not like books.", "He likes books.", "He liked books.");
  near("友達が来た。", "My friend came.", "My friend comes.", "My friend didn't come.", "My friend doesn't come.");
  near("子供たちは遊んだ。", "The children played.", "The children play.", "The children didn't play.", "The children don't play.");
  near("泳げません。", "I can’t swim.", "I couldn't swim.", "I can swim.", "I could swim.");
  near("手紙を書きます。", "I'll write a letter.", "I wrote a letter.", "I won't write a letter.", "I didn't write a letter.");
  near("私は行かない。", "I won't go.", "I didn't go.", "I will go.", "I went.");
  near("何を食べましたか。", "What did you eat?", "What do you eat?");
});

test("a change that could be right as well, or sounds wrong, isn't made", () => {
  assert.deepEqual(nearMeanings("疲れた。", "I'm tired."), ["I'm not tired."]); // "I was tired" is 疲れた too
  assert.deepEqual(nearMeanings("行かなければならない。", "I have to go."), ["I had to go."]);
  assert.deepEqual(nearMeanings("映画を見た。", "I watched a movie yesterday."), ["I didn't watch a movie yesterday."]);
  for (const [japanese, english] of [
    ["これ、見ていい？", "Can I look at this?"],
    ["高いビル。", "Tall building."],
    ["もう見た。", "I have seen it."],
    ["食堂に行って、昼ご飯を食べた。", "I went to the cafeteria and ate lunch."],
    ["待ってください。", "Please wait."],
  ]) assert.deepEqual(nearMeanings(japanese, english), [], english);
});

test("two ways to say the same count as the same", () => {
  const same = (...pairs) => couldMeanTheSame(...pairs.map(([sentence, translation]) => ({ sentence, translation })));
  const tall = ["高いビル。", "Tall building."];
  assert.ok(same(["彼は学校に行った。", "He went to school."], ["学校に行った。", "I went to school."])); // Japanese can leave out who
  assert.ok(same(["日本に行った。", "Bob went to Japan."], ["日本へ行った。", "Bob headed towards Japan."]));
  assert.ok(same(tall, ["ビルは高い。", "The building is tall."]));
  assert.ok(!same(tall, ["高くないビル。", "Not tall building."]));
  assert.ok(!same(tall, ["高かったビル。", "Building that was tall."]));
  assert.equal(plainEnglish("There was no time so didn't go to party."), plainEnglish("Didn't go to the party because there was no time."));
  assert.equal(plainEnglish("Friend gave present to me. (Correct)"), plainEnglish("Friend gave present to me."));
  assert.equal(plainEnglish("Next year, friend go to Japan."), plainEnglish("Friend go to Japan next year."));
});
