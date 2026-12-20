import test from "node:test";
import assert from "node:assert/strict";
import { createStore } from "../../public/js/app/store.js";
import { createTransfer } from "../../public/js/app/transfer.js";

const now = () => new Date(2026, 11, 18);
const browser = (saved, clipboard) => {
  const storage = { saved, read: () => structuredClone(storage.saved), write: (state) => (storage.saved = structuredClone(state)) };
  const store = createStore(storage, now);
  return { storage, store, transfer: createTransfer(store, clipboard) };
};

test("progress copied in one browser replaces what another had, and is saved there", async () => {
  const days = { "2026-12-16": { sessions: [{ length: 30 }] } };
  let text = "";
  const clipboard = { copy: async (t) => void (text = t), paste: async () => text };
  const from = browser({ days, grammarIndex: 6, settings: { deck: "Kaishi" } }, clipboard);
  const to = browser({ grammarIndex: 1, days: { "2026-12-17": { sessions: [] } } }, clipboard);
  assert.equal(await from.transfer.copy(), true);
  to.transfer.replace(await to.transfer.copied());
  for (const { grammarIndex, days: d, settings } of [to.store.state, to.storage.saved])
    assert.deepEqual([grammarIndex, d, settings.deck], [6, days, "Kaishi"]);
});

test("anything else on the clipboard is turned down", async () => {
  for (const text of ["", "猫", "null", "[]", "{}", '{"days":[],"settings":{}}'])
    assert.equal(await browser({}, { paste: async () => text }).transfer.copied(), null, text);
});

test("a browser that blocks the clipboard gives no progress and no crash", async () => {
  const blocked = async () => {
    throw new Error("NotAllowedError");
  };
  const { transfer } = browser({}, { copy: blocked, paste: blocked });
  assert.deepEqual([await transfer.copy(), await transfer.copied()], [false, null]);
});
