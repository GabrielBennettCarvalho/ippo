// Word lookup: finds the Japanese word at a position in a piece of text, undoing
// conjugations (食べなかった → 食べる) the way Yomitan-style dictionaries do.
import { englishForms } from "../english.js";
import { isKind, originals } from "./conjugation.js";
import { plainRomaji, romaji } from "./romaji.js";
import { isJapanese } from "./text.js";

/**
 * words: entries as tools/build_dict.py writes them.
 * vocab: Tae Kim's vocabulary lists, word → [reading, meaning], in the order he teaches them.
 */
export function buildDictionary(words, vocab) {
  const index = new Map(); // written form → entry numbers
  words.forEach(([kanji, kana], i) => {
    for (const form of new Set([...kanji, ...kana])) {
      if (index.has(form)) index.get(form).push(i);
      else index.set(form, [i]);
    }
  });
  const taught = new Map(Object.entries(vocab).map(([w, [reading, meaning]], order) => [w, { reading, meaning, order }]));
  return { entries: words, index, taught };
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

/* ---------- presenting an entry ---------- */

const POS = [
  [/\bv1/, "る-verb"], [/\bv5/, "う-verb"], [/\bn\b.*\bvs\b/, "noun, する-verb"], [/\bvs/, "する-verb"], [/\badj-i/, "い-adjective"],
  [/\badj-na/, "な-adjective"], [/\bprt/, "particle"], [/\bpn/, "pronoun"], [/\badv/, "adverb"], [/\bctr/, "counter"],
  [/\bexp/, "expression"], [/\bint/, "interjection"], [/\bconj/, "conjunction"], [/\bn\b/, "noun"],
];
const posName = (pos) => (/\bvk/.test(pos) ? "irregular verb" : (POS.find(([re]) => re.test(pos)) || [, ""])[1]);

function present([kanji, kana, senses, usuallyKana], matched, how = []) {
  const word = kanji.includes(matched) ? matched : kanji.length && !usuallyKana ? kanji[0] : kana.includes(matched) ? matched : kana[0];
  return {
    word,
    reading: word === kana[0] ? "" : kana.includes(matched) ? matched : kana[0],
    kind: posName(senses[0][0]),
    meanings: senses.slice(0, 3).map((s) => s[1]),
    how,
    inKana: !kanji.length || !!usuallyKana,
  };
}

/** Where the guide teaches this entry, or Infinity. */
function taughtAt({ entries, taught }, i) {
  const [kanji, kana] = entries[i];
  const orders = [...kanji, ...kana].map((form) => {
    const t = taught.get(form);
    return t && (kanji.includes(form) ? !t.reading || kana.includes(t.reading) : !t.reading) ? t.order : Infinity;
  });
  return Math.min(...orders);
}

/** Best entry first: a kana word should not turn up as a rare kanji word's reading. */
function rank(dictionary, ids, text) {
  const { entries, taught } = dictionary;
  const score = (i) => {
    const [kanji, kana, senses, usuallyKana] = entries[i];
    const t = taught.get(text);
    if (kanji.includes(text)) {
      return (kanji[0] === text ? 0 : 1) + (usuallyKana ? 2 : 0) - (t && kana.includes(t.reading) ? 4 : 0);
    }
    // いる is taught in kana and 要る in kanji, so いる in kana is the first one.
    const taughtInKana = t && !t.reading && !kanji.some((k) => taught.has(k));
    const bonus = taughtInKana ? -2 : taughtAt(dictionary, i) < Infinity ? -1.5 : 0;
    if (!kanji.length || usuallyKana) return bonus + (kana[0] === text ? 0 : 1);
    return bonus + (/\bn\b/.test(senses[0][0]) ? 3 : 2);
  };
  return [...ids].sort((a, b) => score(a) - score(b));
}

// Old kanji spellings that look like ordinary words: 今日 + は, or 行く conjugated.
const NOT_WORDS = new Set(["今日は", "今晩は", "行けない"]);

/** The word written exactly as `text`, or null. */
function match(dictionary, text) {
  const { entries, index, taught } = dictionary;
  if (SMALL[text]) return { word: text, reading: "", kind: SMALL[text][0], meanings: [SMALL[text][1]], how: [], inKana: true };
  let best = null;
  let inKana = null;
  for (const form of originals(text)) {
    if (NOT_WORDS.has(form.text)) continue;
    const ids = (index.get(form.text) || []).filter((i) => !form.kind || entries[i][2].some((s) => isKind(s[0], form.kind)));
    if (!ids.length) continue;
    const i = rank(dictionary, ids, form.text)[0];
    // Kanji spellings of words normally written in kana are usually something else conjugated.
    const unlikely = entries[i][3] && entries[i][0].includes(form.text) && !taught.has(form.text);
    const cost = form.how.length + (unlikely ? 3 : 0);
    if (!best || cost < best.cost) best = { cost, i, form };
    if (!inKana && entries[i][3] && taught.get(form.text)?.reading === "") inKana = { cost, i, form };
  }
  // A form of a word the guide teaches in kana comes before a kanji noun it never teaches: いない is いる, not 以内.
  if (inKana && !entries[best.i][3] && taughtAt(dictionary, best.i) === Infinity && /\bn\b/.test(entries[best.i][2][0][0])) best = inKana;
  const t = taught.get(text);
  if (t && (!best || (best.form.how.length > 0 && t.reading !== ""))) {
    return { word: text, reading: t.reading, kind: "", meanings: [t.meaning], how: [], inKana: !t.reading };
  }
  if (!best) return null;
  const entry = present(entries[best.i], best.form.text, best.form.how);
  const hint = taught.get(entry.word)?.reading;
  if (hint && entry.reading && entries[best.i][1].includes(hint)) entry.reading = hint;
  return entry;
}

const LONGEST = 14; // letters tried for one word

/** The longest word starting at `start` that also covers `at`: { start, end, entry } or null. */
function longestFrom(dictionary, run, start, at) {
  for (let end = Math.min(run.length, start + LONGEST); end > at; end--) {
    const entry = match(dictionary, run.slice(start, end));
    if (entry) return { start, end, entry };
  }
  return null;
}

const AFTER_NOUN = /^[はがをにでともへ][ぁ-ん]+$/;

/**
 * Whether a match is really a particle and the start of the next word: 猫はいる is は + いる, not 入る.
 * A word you'd expect in kanji gives way to one you'd expect in kana, or to a verb that reaches further.
 * A word you'd expect in kana only gives way to one that reaches further: は + いない, not はい.
 */
function startsWithParticle(dictionary, run, { start, end, entry }) {
  if (start === 0 || SMALL[entry.word] || !AFTER_NOUN.test(run.slice(start, end))) return false;
  const next = longestFrom(dictionary, run, start + 1, end - 1);
  if (!next) return false;
  const further = next.end > end;
  if (entry.inKana) return further && next.entry.inKana && !SMALL[run.slice(start + 1, end)]; // には is one thing
  return next.entry.inKana || (further && next.entry.kind.includes("verb"));
}

const segmenter = globalThis.Intl?.Segmenter ? new Intl.Segmenter("ja", { granularity: "word" }) : null;

/**
 * The word covering `offset` in `text`: { start, end, entry } or null.
 * Tries every word boundary shortly before the position and keeps the longest match,
 * so clicking anywhere inside 食べなかった finds 食べる.
 */
export function lookup(dictionary, text, offset) {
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
    let found = longestFrom(dictionary, run, start, at);
    if (found && startsWithParticle(dictionary, run, found)) {
      found = start === at ? { start, end: at + 1, entry: match(dictionary, run[at]) } : longestFrom(dictionary, run, start + 1, at);
    }
    if (found && (!best || found.end - found.start > best.end - best.start)) best = found;
  }
  return best && { start: best.start + from, end: best.end + from, entry: best.entry };
}

const HALF_TYPED = 3; // letters before a word is guessed from its start

/** Entries that mean one of these English forms, or are said like this. The first form may be half typed. */
function bestFirst(dictionary, forms, sound) {
  const { entries } = dictionary;
  const sounds = (dictionary.sounds ??= entries.map(([, kana]) => kana.map((k) => plainRomaji(romaji(k)))));
  const meanings = (dictionary.meanings ??= entries.map(([, , senses]) =>
    senses.map(([, gloss]) =>
      gloss.toLowerCase().split("; ").map((g) => {
        const bare = g.replace(/^to /, "").replace(/ \(.*$/, "");
        return { bare, words: bare.split(/\W+/) };
      }),
    ),
  ));
  const [typed] = forms;
  const isStart = (word) => typed.length >= HALF_TYPED && word.startsWith(typed);
  const hits = [];
  entries.forEach(([kanji], i) => {
    let best = Infinity;
    for (const s of sounds[i]) {
      if (s === sound) best = kanji.length ? 2 : 3; // 水 before ミズ
      else if (sound.length > 2 && s.startsWith(sound)) best = Math.min(best, 30 + s.length / 100);
    }
    meanings[i].forEach((sense, s) =>
      sense.forEach(({ bare, words }, n) => {
        if (isStart(bare)) best = Math.min(best, 32 + s * 4 + n + bare.length / 100);
        else if (words.some(isStart)) best = Math.min(best, 60 + s * 4 + n + bare.length / 100);
        forms.forEach((form, f) => {
          if (bare === form) best = Math.min(best, s * 4 + n + f);
          else if (words.includes(form)) best = Math.min(best, 40 + s * 4 + n + f + bare.length / 100);
        });
      }),
    );
    if (best === Infinity) return;
    const order = taughtAt(dictionary, i);
    hits.push([order < Infinity ? best - 8 + order / 1000 : best, i]);
  });
  return hits.sort((a, b) => a[0] - b[0]).map(([, i]) => i);
}

/** Dictionary search box: Japanese (from the start of the word) or English. */
export function search(dictionary, query, limit = 30) {
  const { entries, index } = dictionary;
  const q = query.trim().toLowerCase();
  if (!q) return [];
  if (isJapanese(q[0])) {
    const exact = match(dictionary, q);
    const ids = new Set();
    for (const [form, list] of index) if (form.startsWith(q)) list.forEach((i) => ids.add(i));
    const rest = [...ids]
      .map((i) => ({ i, size: Math.min(...[...entries[i][0], ...entries[i][1]].filter((f) => f.startsWith(q)).map((f) => f.length)) }))
      .sort((a, b) => a.size - b.size)
      .map(({ i }) => present(entries[i], q))
      .filter((e) => !exact || e.word !== exact.word || e.reading !== exact.reading);
    return [...(exact ? [exact] : []), ...rest].slice(0, limit);
  }
  return bestFirst(dictionary, englishForms(q), plainRomaji(q)).slice(0, limit).map((i) => present(entries[i], ""));
}
