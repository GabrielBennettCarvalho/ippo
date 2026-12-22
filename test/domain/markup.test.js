import test from "node:test";
import assert from "node:assert/strict";
import { withoutTags } from "../../web/js/domain/markup.js";

test("a sentence loses its tags and keeps its words", () => {
  assert.equal(withoutTags('<b class="x">猫</b>が<i>好き</i>。'), "猫が好き。");
});
