import test from "node:test";
import assert from "node:assert/strict";
import { SCREENS, backFrom, createNavigation } from "../../web/js/app/navigation.js";
import { createStore } from "../../web/js/app/store.js";
import { NAMES, backArrow } from "../../web/js/ui/back.js";

function walk(...views) {
  const store = createStore({ read: () => ({}), write() {} }, () => new Date(2026, 11, 18));
  const entered = [];
  const screens = Object.fromEntries(Object.keys(SCREENS).map((id) => [id, { enter: ({ isBack }) => entered.push([id, isBack]) }]));
  const navigation = createNavigation(store, screens);
  store.state.today = { check: { lesson: 0 } };
  store.state.missed = { 5: { questions: [{}] } };
  store.ui.missed = 5;
  for (const view of views) navigation.go(view);
  return { ...store, ...navigation, entered, from: () => backFrom(store) };
}

test("back leads through the screens you came by, and ends on the main page", () => {
  const app = walk("tests", "missed", "check", "words");
  const seen = [];
  while (app.ui.view !== "home") seen.push((app.back(), app.ui.view));
  assert.deepEqual(seen, ["check", "missed", "tests", "home"]);
  assert.deepEqual(app.entered.at(-1), ["home", true]);
  assert.equal(walk("tests", "home", "words").from(), "home");
});

test("going between two screens doesn't make back go in circles", () => {
  const app = walk("tests", "words", "tests", "words", "tests");
  assert.equal(app.from(), "home");
  assert.equal(walk("tests", "tests").from(), "home");
});

test("back skips a screen with nothing left on it", () => {
  const app = walk("tests", "missed", "check");
  app.state.missed = {}; // passed
  assert.equal(app.from(), "tests");
  assert.equal(walk("session", "done").from(), "home");
  const next = walk("guide", "tests", "check");
  next.state.today.check = null;
  next.go("roadmap");
  next.state.today.check = { lesson: 1 };
  assert.equal(next.from(), "tests"); // a later test isn't the one you came from
});

test("every screen but the main page has the arrow, and every screen it can lead to has a name", () => {
  for (const view of Object.keys(SCREENS)) {
    const app = walk(view);
    assert.equal(backArrow(app).includes('data-action="back"'), view !== "home");
    if (view !== "done") assert.ok(NAMES[view], view);
  }
});
