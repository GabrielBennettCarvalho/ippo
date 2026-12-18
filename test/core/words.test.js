import test from "node:test";
import assert from "node:assert/strict";
import { isSaved, toggleSaved } from "../../public/js/core/words.js";

test("saves a word in front and takes it out again", () => {
  const cat = { word: "猫", reading: "ねこ", meanings: ["cat"], kind: "noun", how: [] };
  const list = toggleSaved([{ word: "犬", reading: "いぬ", meanings: ["dog"] }], cat);
  assert.deepEqual(list[0], { word: "猫", reading: "ねこ", meanings: ["cat"] });
  assert.equal(isSaved(list, { word: "猫", reading: "びょう" }), false); // same kanji, another word
  assert.equal(toggleSaved(list, cat).length, 1);
});
