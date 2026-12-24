import test from "node:test";
import assert from "node:assert/strict";
import { closest, meaningChoices } from "../../web/js/domain/choices.js";

const card = (sentence, translation) => ({ sentence, translation });

test("knowing the word isn't enough to pick what a sentence means", () => {
  const tall = card("ビルは高くなかった。", "The building was not tall.");
  const { options, right } = meaningChoices(tall, [tall, card("猫だ。", "It's a cat."), card("寒い。", "It's cold.")]);
  assert.equal(options[right], tall.translation);
  assert.deepEqual([...options].sort(), ["The building is not tall.", "The building is tall.", "The building was not tall.", "The building was tall."]);
});

test("where the ending can't change, the closest sentences are the others", () => {
  const all = [card("高くなかったビル。", "Building that was not tall."), card("高いビル。", "Tall building."), card("高くないビル。", "Not tall building."),
    card("高かったビル。", "Building that was tall."), card("静かな人。", "Quiet person."), card("ビルは高い。", "The building is tall.")];
  const { options } = meaningChoices(all[1], all);
  assert.equal(options.length, 4);
  assert.ok(options.includes("Not tall building.") && options.includes("Building that was tall."));
  assert.ok(!options.includes("The building is tall.")); // that would be right too
});

test("a long text isn't closer just for being long", () => {
  const letters = (text) => new Set(text);
  assert.deepEqual(closest("静かな人", ["ボブは静かな町が好きじゃなかった人", "きれいな人"], letters, 1), ["きれいな人"]);
});
