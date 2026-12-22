import test from "node:test";
import assert from "node:assert/strict";
import { bookmark, isAtBookmark, moveBookmark, opening, settle } from "../../web/js/domain/reading.js";

const lessons = [{ parts: 2 }, { parts: 3 }];
const at = (grammarIndex, grammarPart) => ({ grammarIndex, grammarPart });

test("finishing a lesson moves the bookmark to the next one", () => {
  const state = at(0, 1);
  moveBookmark(state, { lesson: 0, part: 2 }, lessons);
  assert.deepEqual(state, at(1, 0));
  assert.deepEqual(settle({ lesson: 0, part: 2 }, lessons), { lesson: 1, part: 0 });
});

test("rereading an old lesson leaves the bookmark alone", () => {
  const state = at(1, 1);
  moveBookmark(state, { lesson: 0, part: 2 }, lessons);
  assert.deepEqual(state, at(1, 1));
  assert.deepEqual([opening(state, 0).part, opening(state, 1).part], [0, 1]);
});

test("only the part you're up to is at the bookmark", () => {
  const places = [{ lesson: 1, part: 1 }, { lesson: 1, part: 0 }, { lesson: 0, part: 1 }];
  assert.deepEqual(places.map((place) => isAtBookmark(at(1, 1), place)), [true, false, false]);
});

test("after the last lesson there is still something to show", () => {
  const state = at(1, 2);
  moveBookmark(state, { lesson: 1, part: 3 }, lessons);
  assert.equal(state.grammarIndex, 2);
  assert.deepEqual(bookmark(state, lessons), { lesson: 1, part: 0 });
});
