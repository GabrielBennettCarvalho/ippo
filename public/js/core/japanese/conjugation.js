// Undoing conjugations: 食べなかった → 食べない → 食べる.

// Each rule: [ending, what to put back, kind of word the ending leaves you with,
// kinds it can attach after (empty = only at the very end), name]
const RULES = [];
const rule = (from, to, kind, name, after = []) => RULES.push([from, to, kind, after, name]);

const GODAN = {
  う: ["わ", "い", "え", "お", "った", "って"],
  く: ["か", "き", "け", "こ", "いた", "いて"],
  ぐ: ["が", "ぎ", "げ", "ご", "いだ", "いで"],
  す: ["さ", "し", "せ", "そ", "した", "して"],
  つ: ["た", "ち", "て", "と", "った", "って"],
  ぬ: ["な", "に", "ね", "の", "んだ", "んで"],
  ぶ: ["ば", "び", "べ", "ぼ", "んだ", "んで"],
  む: ["ま", "み", "め", "も", "んだ", "んで"],
  る: ["ら", "り", "れ", "ろ", "った", "って"],
};

// Endings that follow a verb's "ます stem".
const STEM_ENDINGS = [
  ["ます", "polite"], ["ました", "polite past"], ["ません", "polite negative"],
  ["ませんでした", "polite negative past"], ["ましょう", "polite “let's”"],
  ["なさい", "firm request"], ["ながら", "while doing"], ["そう", "looks like"],
];

function verbStem(stem, dict, kind) {
  for (const [end, name] of STEM_ENDINGS) rule(stem + end, dict, kind, name);
  rule(stem + "たい", dict, kind, "want to", ["adj"]);
  rule(stem + "すぎる", dict, kind, "too much", ["v1"]);
}
function pastAndTe(ta, te, dict, kind) {
  rule(ta, dict, kind, "past");
  rule(ta + "ら", dict, kind, "if / when");
  rule(ta + "り", dict, kind, "doing things like");
  rule(te, dict, kind, "て-form", ["te"]);
}

// 行く is the one く-verb with って/った. Listed first so 行った is not read as 行う.
pastAndTe("行った", "行って", "行く", "v5");
pastAndTe("いった", "いって", "いく", "v5");
for (const [u, [a, i, e, o, ta, te]] of Object.entries(GODAN)) {
  verbStem(i, u, "v5");
  pastAndTe(ta, te, u, "v5");
  rule(i, u, "v5", "stem");
  rule(a + "ない", u, "v5", "negative", ["adj"]);
  rule(a + "ず", u, "v5", "without doing");
  rule(a + "れる", u, "v5", "passive", ["v1"]);
  rule(a + "せる", u, "v5", "causative", ["v1"]);
  rule(e + "る", u, "v5", "can", ["v1"]);
  rule(e + "ば", u, "v5", "if");
  rule(e, u, "v5", "command");
  rule(o + "う", u, "v5", "let's / intend to");
}

verbStem("", "る", "v1");
pastAndTe("た", "て", "る", "v1");
rule("", "る", "v1", "stem");
rule("ない", "る", "v1", "negative", ["adj"]);
rule("ず", "る", "v1", "without doing");
rule("られる", "る", "v1", "passive / can", ["v1"]);
rule("させる", "る", "v1", "causative", ["v1"]);
rule("れば", "る", "v1", "if");
rule("ろ", "る", "v1", "command");
rule("よう", "る", "v1", "let's / intend to");

for (const [dict, kind, i, a, o] of [["する", "vs", "し", "し", "し"], ["くる", "vk", "き", "こ", "こ"], ["来る", "vk", "来", "来", "来"]]) {
  verbStem(i, dict, kind);
  pastAndTe(i + "た", i + "て", dict, kind);
  rule(a + "ない", dict, kind, "negative", ["adj"]);
  rule(o + "よう", dict, kind, "let's / intend to");
}
rule("できる", "する", "vs", "can", ["v1"]);
rule("される", "する", "vs", "passive", ["v1"]);
rule("させる", "する", "vs", "causative", ["v1"]);
rule("すれば", "する", "vs", "if");
rule("こられる", "くる", "vk", "passive / can", ["v1"]);
rule("来られる", "来る", "vk", "passive / can", ["v1"]);
rule("くれば", "くる", "vk", "if");
rule("来れば", "来る", "vk", "if");

for (const te of ["て", "で"]) {
  rule(`${te}いる`, te, "te", "ongoing", ["v1"]);
  rule(`${te}る`, te, "te", "ongoing, casual", ["v1"]);
  rule(`${te}ください`, te, "te", "please do");
  rule(`${te}みる`, te, "te", "try doing", ["v1"]);
  rule(`${te}しまう`, te, "te", "completely / by accident", ["v5"]);
  rule(`${te}おく`, te, "te", "in advance", ["v5"]);
  rule(`${te}くれる`, te, "te", "do for me", ["v1"]);
  rule(`${te}あげる`, te, "te", "do for someone", ["v1"]);
  rule(`${te}もらう`, te, "te", "have someone do", ["v5"]);
}

rule("くない", "い", "adj", "negative", ["adj"]);
rule("かった", "い", "adj", "past");
rule("かったら", "い", "adj", "if / when");
rule("くて", "い", "adj", "て-form");
rule("ければ", "い", "adj", "if");
rule("く", "い", "adj", "adverb, “-ly”");
rule("さ", "い", "adj", "noun, “-ness”");
rule("そう", "い", "adj", "looks like");

/**
 * Every dictionary form this text could come from, shortest chain first:
 * { text, kind, how }, where kind is null for the text itself.
 */
export function originals(text) {
  const found = [{ text, kind: null, how: [] }];
  const seen = new Set([text + "|"]);
  for (let i = 0; i < found.length; i++) {
    const word = found[i];
    if (word.how.length >= 4) continue;
    for (const [from, to, kind, after, name] of RULES) {
      if (!word.text.endsWith(from)) continue;
      if (word.kind && !after.includes(word.kind)) continue;
      const before = word.text.slice(0, word.text.length - from.length) + to;
      if (before.length < 2 && from === "") continue;
      const key = `${before}|${kind}`;
      if (seen.has(key)) continue;
      seen.add(key);
      found.push({ text: before, kind, how: [name, ...word.how] });
    }
  }
  return found;
}

/** Whether a dictionary entry's part of speech can conjugate the way `kind` does. */
export const isKind = (pos, kind) =>
  kind === "v5" ? /\bv5/.test(pos)
  : kind === "v1" ? /\bv1/.test(pos)
  : kind === "vs" ? /\bvs-i/.test(pos)
  : kind === "vk" ? /\bvk/.test(pos)
  : kind === "adj" ? /\badj-i/.test(pos) || /\baux-adj/.test(pos)
  : false;
