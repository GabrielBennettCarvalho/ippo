import test from "node:test";
import assert from "node:assert/strict";
import { romajiOf } from "../../web/js/domain/words.js";

test("romaji comes from the reading, and can be switched off", () => {
  assert.equal(romajiOf({ word: "猫", reading: "ねこ" }, { romaji: true }), "neko");
  assert.equal(romajiOf({ word: "ねこ", reading: "" }, { romaji: true }), "neko");
  assert.equal(romajiOf({ word: "猫", reading: "ねこ" }, { romaji: false }), "");
});
