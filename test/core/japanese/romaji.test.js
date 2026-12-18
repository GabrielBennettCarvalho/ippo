import test from "node:test";
import assert from "node:assert/strict";
import { romaji } from "../../../public/js/core/japanese/romaji.js";

test("spells kana in romaji", () => {
  const cases = {
    がくせい: "gakusei", ともだち: "tomodachi", きんようび: "kin'youbi", とうきょう: "toukyou", ちょっと: "chotto",
    まっちゃ: "matcha", ざっし: "zasshi", じゅうにがつ: "juunigatsu", しゃしん: "shashin", つづく: "tsuzuku",
    コーヒー: "koohii", パーティー: "paatii", ファン: "fan", ウィキ: "wiki", りょこう: "ryokou", こんにちは: "konnichiha",
  };
  for (const [kana, expected] of Object.entries(cases)) assert.equal(romaji(kana), expected, kana);
});

test("particles are spelled the way they're said", () => {
  assert.deepEqual(["は", "へ", "を", "が"].map(romaji), ["wa", "e", "o", "ga"]);
});

test("gives up on kanji instead of guessing", () => assert.equal(romaji("学せい"), ""));
