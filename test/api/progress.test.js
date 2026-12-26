import { test } from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { openProgress } from "../../api/progress.ts";

// ":memory:" is a database that lives in RAM and disappears when the test ends.

test("someone who never saved has no progress", () => {
  const progress = openProgress(":memory:");
  assert.equal(progress.load("mika"), null);
});

test("what you save is what you load", () => {
  const progress = openProgress(":memory:");
  const state = { grammarIndex: 3, saved: [{ word: "犬", reading: "いぬ" }], settings: { theme: "dark" } };
  progress.save("mika", state);
  assert.deepEqual(progress.load("mika"), state);
});

test("saving again replaces the old save", () => {
  const progress = openProgress(":memory:");
  progress.save("mika", { grammarIndex: 1 });
  progress.save("mika", { grammarIndex: 2 });
  assert.deepEqual(progress.load("mika"), { grammarIndex: 2 });
});

test("each person has their own progress", () => {
  const progress = openProgress(":memory:");
  progress.save("mika", { grammarIndex: 1 });
  progress.save("ren", { grammarIndex: 9 });
  assert.deepEqual(progress.load("mika"), { grammarIndex: 1 });
  assert.deepEqual(progress.load("ren"), { grammarIndex: 9 });
  assert.equal(progress.load("sora"), null);
});

test("a save is still there after the database is opened again", () => {
  const folder = mkdtempSync(join(tmpdir(), "ippo-"));
  const file = join(folder, "ippo.db");
  try {
    const before = openProgress(file);
    before.save("mika", { grammarIndex: 5 });
    before.close(); // Windows won't delete a file that's still open
    const after = openProgress(file);
    const loaded = after.load("mika");
    after.close();
    assert.deepEqual(loaded, { grammarIndex: 5 });
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
});
