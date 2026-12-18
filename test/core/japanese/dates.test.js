import test from "node:test";
import assert from "node:assert/strict";
import { dateParts } from "../../../public/js/core/japanese/dates.js";

const read = (y, m, d) => Object.values(dateParts(new Date(y, m - 1, d))).map((p) => p.reading);

test("reads dates the way they're said", () => {
  assert.deepEqual(read(2026, 12, 18), ["じゅうにがつ", "じゅうはちにち", "きんようび"]);
  assert.deepEqual(read(2026, 4, 1), ["しがつ", "ついたち", "すいようび"]);
  assert.deepEqual(read(2026, 9, 20), ["くがつ", "はつか", "にちようび"]);
  assert.deepEqual(read(2026, 10, 31), ["じゅうがつ", "さんじゅういちにち", "どようび"]);
});

test("金 in a date is Friday, not money", () => {
  const { weekday } = dateParts(new Date(2026, 11, 18));
  assert.deepEqual([weekday.text, weekday.word, weekday.meaning], ["金", "金曜日", "Friday"]);
});
