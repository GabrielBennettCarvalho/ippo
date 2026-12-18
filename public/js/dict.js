// Word lookup: finds the Japanese word at a position in a piece of text, undoing
// conjugations (食べなかった → 食べる) the way Yomitan-style dictionaries do.

let loading = null;
let entries = [];
const index = new Map(); // written form → entry numbers
let taught = new Map(); // Tae Kim's vocabulary lists: word → { reading, meaning, order }

const fetchJson = (path) => fetch(path).then((r) => r.json());

export function loadDictionary(read = fetchJson) {
  loading ||= Promise.all([read("/data/dict/words.json"), read("/data/guide/vocab.json")]).then(
    ([data, vocab]) => {
      taught = new Map(Object.entries(vocab).map(([w, [reading, meaning]], order) => [w, { reading, meaning, order }]));
      entries = data;
      data.forEach(([kanji, kana], i) => {
        for (const form of new Set([...kanji, ...kana])) {
          if (index.has(form)) index.get(form).push(i);
          else index.set(form, [i]);
        }
      });
    },
    (error) => {
      loading = null; // let the next lookup try again
      throw error;
    },
  );
  return loading;
}

/* ---------- small words, explained for a beginner ---------- */

const SMALL = {
  は: ["particle, said わ", "marks the topic: “as for …”"],
  が: ["particle", "marks who or what does it; between sentences: “but”"],
  を: ["particle, said お", "marks what the action is done to"],
  に: ["particle", "to, at, in, on (a target, place or time)"],
  へ: ["particle, said え", "toward"],
  で: ["particle", "at, by, with (where or how it's done)"],
  と: ["particle", "and, with; also marks a quote"],
  も: ["particle", "also, too; even"],
  の: ["particle", "’s, of (links nouns); turns a verb into a noun"],
  か: ["particle", "makes a question; or"],
  ね: ["sentence ending", "…right? isn't it?"],
  よ: ["sentence ending", "you know (telling someone something new)"],
  や: ["particle", "and (among other things)"],
  から: ["particle", "from; because"],
  まで: ["particle", "until, as far as"],
  だ: ["copula, casual", "is, am, are"],
  です: ["copula, polite", "is, am, are"],
  だった: ["copula, casual past", "was, were"],
  でした: ["copula, polite past", "was, were"],
  じゃない: ["copula, casual negative", "is not"],
  じゃなかった: ["copula, casual negative past", "was not"],
};

/* ---------- undoing conjugations ---------- */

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

/** Every dictionary form this text could come from, shortest chain first. */
function originals(text) {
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

const isKind = (pos, kind) =>
  kind === "v5" ? /\bv5/.test(pos)
  : kind === "v1" ? /\bv1/.test(pos)
  : kind === "vs" ? /\bvs-i/.test(pos)
  : kind === "vk" ? /\bvk/.test(pos)
  : kind === "adj" ? /\badj-i/.test(pos) || /\baux-adj/.test(pos)
  : false;

/* ---------- presenting an entry ---------- */

const POS = [
  [/\bv1/, "る-verb"], [/\bv5/, "う-verb"], [/\bn\b.*\bvs\b/, "noun, する-verb"], [/\bvs/, "する-verb"], [/\badj-i/, "い-adjective"],
  [/\badj-na/, "な-adjective"], [/\bprt/, "particle"], [/\bpn/, "pronoun"], [/\badv/, "adverb"], [/\bctr/, "counter"],
  [/\bexp/, "expression"], [/\bint/, "interjection"], [/\bconj/, "conjunction"], [/\bn\b/, "noun"],
];
const posName = (pos) => (/\bvk/.test(pos) ? "irregular verb" : (POS.find(([re]) => re.test(pos)) || [, ""])[1]);

function present(i, matched, how = []) {
  const [kanji, kana, senses, usuallyKana] = entries[i];
  const word = kanji.includes(matched) ? matched : kanji.length && !usuallyKana ? kanji[0] : kana.includes(matched) ? matched : kana[0];
  return {
    word,
    reading: word === kana[0] ? "" : kana.includes(matched) ? matched : kana[0],
    kind: posName(senses[0][0]),
    meanings: senses.slice(0, 3).map((s) => s[1]),
    how,
  };
}

/** Where the guide teaches this entry, or Infinity. */
function taughtAt(i) {
  const [kanji, kana] = entries[i];
  const orders = [...kanji, ...kana].map((form) => {
    const t = taught.get(form);
    return t && (kanji.includes(form) ? !t.reading || kana.includes(t.reading) : !t.reading) ? t.order : Infinity;
  });
  return Math.min(...orders);
}

/** Best entry first: a kana word should not turn up as a rare kanji word's reading. */
function rank(ids, text) {
  const score = (i) => {
    const [kanji, kana, senses, usuallyKana] = entries[i];
    const t = taught.get(text);
    if (kanji.includes(text)) {
      return (kanji[0] === text ? 0 : 1) + (usuallyKana ? 2 : 0) - (t && kana.includes(t.reading) ? 4 : 0);
    }
    const bonus = taughtAt(i) < Infinity ? -1.5 : 0;
    if (!kanji.length || usuallyKana) return bonus + (kana[0] === text ? 0 : 1);
    return bonus + (/\bn\b/.test(senses[0][0]) ? 3 : 2);
  };
  return [...ids].sort((a, b) => score(a) - score(b));
}

// Old kanji spellings that look like ordinary words: 今日 + は, or 行く conjugated.
const NOT_WORDS = new Set(["今日は", "今晩は", "行けない"]);

/** The word written exactly as `text`, or null. */
function match(text) {
  if (SMALL[text]) return { word: text, reading: "", kind: SMALL[text][0], meanings: [SMALL[text][1]], how: [] };
  let best = null;
  for (const form of originals(text)) {
    if (NOT_WORDS.has(form.text)) continue;
    const ids = (index.get(form.text) || []).filter((i) => !form.kind || entries[i][2].some((s) => isKind(s[0], form.kind)));
    if (!ids.length) continue;
    const i = rank(ids, form.text)[0];
    // Kanji spellings of words normally written in kana are usually something else conjugated.
    const unlikely = entries[i][3] && entries[i][0].includes(form.text) && !taught.has(form.text);
    const cost = form.how.length + (unlikely ? 3 : 0);
    if (!best || cost < best.cost) best = { cost, i, form };
  }
  const t = taught.get(text);
  if (t && (!best || (best.form.how.length > 0 && t.reading !== ""))) {
    return { word: text, reading: t.reading, kind: "", meanings: [t.meaning], how: [] };
  }
  if (!best) return null;
  const entry = present(best.i, best.form.text, best.form.how);
  const hint = taught.get(entry.word)?.reading;
  if (hint && entry.reading && entries[best.i][1].includes(hint)) entry.reading = hint;
  return entry;
}

const JAPANESE = /[\u3005\u3040-\u30ff\u3400-\u9fff]/;
export const isJapanese = (ch) => JAPANESE.test(ch || "");
const segmenter = globalThis.Intl?.Segmenter ? new Intl.Segmenter("ja", { granularity: "word" }) : null;

/**
 * The word covering `offset` in `text`: { start, end, entry } or null.
 * Tries every word boundary shortly before the position and keeps the longest match,
 * so clicking anywhere inside 食べなかった finds 食べる.
 */
export function lookup(text, offset) {
  if (!isJapanese(text[offset])) return null;
  let from = offset;
  while (from > 0 && isJapanese(text[from - 1])) from--;
  let to = offset + 1;
  while (to < text.length && isJapanese(text[to])) to++;
  const run = text.slice(from, to);
  const at = offset - from;

  const starts = segmenter ? [...segmenter.segment(run)].map((s) => s.index).filter((i) => i <= at && i > at - 12) : [];
  if (!starts.includes(at)) starts.push(at);

  let best = null;
  for (const start of starts) {
    for (let end = Math.min(run.length, start + 14); end > at; end--) {
      if (best && end - start <= best.end - best.start) break;
      const entry = match(run.slice(start, end));
      if (entry) best = { start, end, entry };
    }
  }
  return best && { start: best.start + from, end: best.end + from, entry: best.entry };
}

/** Dictionary search box: Japanese (from the start of the word) or English. */
export function search(query, limit = 30) {
  const q = query.trim().toLowerCase();
  if (!q) return [];
  if (isJapanese(q[0])) {
    const exact = match(q);
    const ids = new Set();
    for (const [form, list] of index) if (form.startsWith(q)) list.forEach((i) => ids.add(i));
    const rest = [...ids]
      .map((i) => ({ i, size: Math.min(...[...entries[i][0], ...entries[i][1]].filter((f) => f.startsWith(q)).map((f) => f.length)) }))
      .sort((a, b) => a.size - b.size)
      .map(({ i }) => present(i, q))
      .filter((e) => !exact || e.word !== exact.word || e.reading !== exact.reading);
    return [...(exact ? [exact] : []), ...rest].slice(0, limit);
  }
  const hits = [];
  entries.forEach(([, , senses], i) => {
    let best = Infinity;
    senses.forEach(([, gloss], s) =>
      gloss.toLowerCase().split("; ").forEach((g, n) => {
        const bare = g.replace(/^to /, "").replace(/ \(.*$/, "");
        if (bare === q) best = Math.min(best, s * 4 + n);
        else if (bare.split(/\W+/).includes(q)) best = Math.min(best, 40 + s * 4 + n + bare.length / 100);
      }),
    );
    if (best === Infinity) return;
    const order = taughtAt(i);
    hits.push([order < Infinity ? best - 8 + order / 1000 : best, i]);
  });
  return hits.sort((a, b) => a[0] - b[0]).slice(0, limit).map(([, i]) => present(i, ""));
}
