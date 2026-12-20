// Reads the imports in public/js and fails when one breaks the table in CLAUDE.md.
import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, posix, sep } from "node:path";

const publicDir = fileURLToPath(new URL("../public", import.meta.url));
const files = readdirSync(join(publicDir, "js"), { recursive: true })
  .filter((f) => f.endsWith(".js"))
  .map((f) => `js/${f.split(sep).join("/")}`);

/** Code without comments, so a word in an explanation isn't taken for its use. */
const code = (file) => readFileSync(join(publicDir, file), "utf8").replace(/\/\*[\s\S]*?\*\/|(?<=^|\s)\/\/.*$/gm, "");
const importsOf = (file) =>
  [...code(file).matchAll(/(?:from|import)\s*\(?\s*["'](\.[^"']+)["']/g)].map((m) => posix.join(posix.dirname(file), m[1]));
const layerOf = (file) => file.match(/^js\/(core|app|io|ui)\//)?.[1] ?? (file.startsWith("data/") ? "data" : "top");

const BROWSER = /\b(document|window|localStorage|fetch|matchMedia|confirm|alert)\b\s*[.(]/;
const LAYERS = {
  core: { may: ["core"], never: [BROWSER, /\bDate\.now\(/, /\bnew Date\(\s*\)/] },
  app: { may: ["core", "app", "data"], never: [BROWSER] },
  io: { may: ["core", "io"], never: [] },
  ui: { may: ["core", "app", "ui", "data"], never: [/\b(localStorage|fetch)\b\s*[.(]/] },
};

for (const [layer, { may, never }] of Object.entries(LAYERS)) {
  test(`${layer}/ only reaches inward`, () => {
    for (const file of files.filter((f) => layerOf(f) === layer)) {
      for (const target of importsOf(file)) assert.ok(may.includes(layerOf(target)), `${file} imports ${target}`);
      for (const pattern of never) assert.doesNotMatch(code(file), pattern, file);
    }
  });
}

test("no import cycles", () => {
  const visit = (file, path) => {
    assert.ok(!path.includes(file), `cycle: ${[...path, file].join(" → ")}`);
    if (layerOf(file) !== "data") for (const target of importsOf(file)) visit(target, [...path, file]);
  };
  for (const file of files) visit(file, []);
});

test("addresses don't start at the root, since GitHub Pages serves ippo from /ippo/", () => {
  for (const file of files) assert.doesNotMatch(code(file), /["'`(]\/(data|js|css)\//, file);
  assert.doesNotMatch(readFileSync(join(publicDir, "index.html"), "utf8"), /(src|href)="\//);
});

test("main.js is the only file outside the layers", () => {
  assert.deepEqual(files.filter((f) => layerOf(f) === "top"), ["js/main.js"]);
});
