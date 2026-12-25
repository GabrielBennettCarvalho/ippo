// The same English sentence in another tense, or with and without "not": "The building was not tall" next to
// "The building is not tall". Only sentences it can change without a mistake; for the rest there's nothing.
import { ending } from "./japanese/ending.js";

const IRREGULAR = `be was, become became, begin began, break broke, bring brought, build built, buy bought, catch caught, choose chose,
  come came, do did, draw drew, drink drank, drive drove, eat ate, fall fell, feel felt, find found, fly flew, forget forgot, get got,
  give gave, go went, grow grew, have had, hear heard, hold held, keep kept, know knew, leave left, lend lent, lose lost, make made,
  meet met, pay paid, ride rode, run ran, say said, see saw, sell sold, send sent, sing sang, sit sat, sleep slept, speak spoke,
  spend spent, stand stood, swim swam, take took, teach taught, tell told, think thought, throw threw, understand understood,
  wake woke, wear wore, win won, write wrote`;
const REGULAR = `agree, answer, arrive, ask, believe, belong, borrow, call, carry, change, clean, climb, close, collect, cook, cry, dance,
  decide, die, dislike, end, enjoy, enter, exercise, finish, hate, help, hope, hurry, invite, learn, like, listen, live, look, love,
  move, need, open, order, paint, plan, play, practice, prefer, prepare, promise, rain, receive, remember, rest, return, save, seem,
  smell, smile, smoke, snow, start, stay, stop, study, talk, taste, thank, travel, try, turn, use, visit, wait, walk, want, wash,
  watch, wish, work, worry`;

const list = (text) => text.split(",").map((entry) => entry.trim());
const withEnding = (base, s) =>
  /[^aeiou]y$/.test(base) ? base.slice(0, -1) + (s ? "ies" : "ied")
  : s ? base + (/(?:[sxo]|ch|sh)$/.test(base) ? "es" : "s")
  : /^(?:stop|plan|prefer)$/.test(base) ? `${base}${base.at(-1)}ed`
  : base + (base.endsWith("e") ? "d" : "ed");

const VERBS = new Map([
  ...list(IRREGULAR).slice(1).map((entry) => entry.split(" ")),
  ...list(REGULAR).map((base) => [base, withEnding(base)]),
].map(([base, past]) => [base, { base, past, does: base === "have" ? "has" : withEnding(base, true) }]));
const PASTS = new Map([...VERBS.values()].map((verb) => [verb.past, verb]));
const DOES = new Map([...VERBS.values()].map((verb) => [verb.does, verb]));

const NOT = "(?<not> not|n't)?";
const ADVERB = "(?<adverb> (?:really|also|often|usually|always|sometimes|still|only))?";
const BE = new RegExp(`(?<start>^|\\b(?<who>\\w+) )(?<be>am|is|are|was|were)${NOT}(?= |[.!?]|$)`, "i");
const SHORT_BE = /\b(?:(?<i>I)'m|(?<they>you|we|they)'re|(?<it>he|she|it|that|this|there)'s)(?<not> not)?(?! (?:been|got)\b)(?= )/i;
const CAN = /\b(?:(?<can>can|could)(?<not>not| not|n't)?|can't)(?= )/i;
const WILL = new RegExp(`(?:\\b(?<will>will)(?<not> not)?|\\b(?<wont>won't)|(?<short>'ll)(?<shortNot> not)?)${ADVERB} (?<verb>\\w+)`, "i");
const DO_NOT = new RegExp(`\\b(?<do>do|does|did)(?: not|(?<short>n't))${ADVERB} (?<verb>\\w+)`, "i");
const DID_YOU = /\b(?<do>do|does|did) (?<who>I|you|we|they|he|she|it) (?=\w)/i;
const PLAIN = new RegExp(`^(?<who>I|you|we|they|he|she|it|(?:the|my|your|his|her|our|this|that) \\w+)${ADVERB} (?<verb>\\w+)(?! not\\b)(?![\\w'])`, "i");

// Left as they are: another tense or "not" would sound wrong, or mean the same.
const NO_CHANGE = /[([;]|^(?:you know,|when|if|because|since|after|before|while|although|please|let's|whether|even while|I hear|I heard)\b|\b(?:must|should|would|may|might|shall|used to|never|nothing|nobody|no|none|neither|without|hardly|doubt|not to|can't not|the better|the more)\b|n't (?:it|he|she|they|you|we|i)\b|\b(?:can|could) (?:I|you|we)\b/i; // "Could I …?" is only a politer "Can I …?"
const SAYS_WHEN = /\b(?:yesterday|tomorrow|tonight|last|ago|next|now|soon|just|already|yet|since|lately|recently|will be)\b/i;
const NEEDS_NOT = /\b(?:any\w*|yet|either|at all|much|many|ever)\b/i;
const NEEDS_YES = /\b(?:some\w*|already|too|still|always|also|only|really|just|few|all|both|every(?:thing|one|body))\b/i;

const capital = (text, like) => (/^[A-Z]/.test(like) ? text[0].toUpperCase() + text.slice(1) : text);
/** Whether it goes with "do" and not with "does". who: the words before the verb. */
const isPlural = (who) => /(?:^| )(?:I|me|you|we|they|children|people|men|women|\w+[^s'\W]s)$/i.test(who) && !/(?:^| )this$/i.test(who);
/** "has become", "had changed": a tense of its own. */
const isHelping = (verb, after) => /^ha(?:ve|s|d)$/.test(verb) && /^ (?:\w+(?:ed|en|ne|wn)|been|become|come)\b/.test(after);

/** How to say it in the four ways. Each entry: what to look for, and what it says and how to say it otherwise. */
const WAYS = [
  [SHORT_BE, ({ i, they, it, not }) => {
    const who = i ?? they ?? it;
    return { past: false, negative: Boolean(not), say: (past, no) =>
      (past ? `${who} ${they ? "were" : "was"}` : i ? "I'm" : they ? `${who}'re` : `${who}'s`) + (no ? " not" : "") };
  }],
  [BE, ({ start, who, be, not }) => {
    const word = be.toLowerCase();
    const now = /^(?:are|were)$/.test(word) ? "are" : who === "I" || word === "am" ? "am" : "is";
    const short = not === "n't";
    return { past: /^w/.test(word), negative: Boolean(not), say: (past, no) =>
      start + (past ? (now === "are" ? "were" : "was") : now) + (!no ? "" : short && (past || now !== "am") ? "n't" : " not") };
  }],
  [CAN, ({ can, not }, [found]) => {
    const past = /^could/i.test(found);
    return { past, negative: Boolean(not) || !can, say: (then, no) => (then ? "could" : "can") + (!no ? "" : then ? "n't" : "'t") };
  }],
  [WILL, ({ will, not, wont, short, shortNot, adverb = "", verb }) => {
    const known = VERBS.get(verb);
    return known && { past: false, negative: Boolean(not ?? wont ?? shortNot), say: (past, no) =>
      short && (past || no) ? ` ${no ? `${past ? "didn't" : "won't"}${adverb} ${verb}` : `${adverb.trim()} ${known.past}`.trim()}`
      : past ? (no ? `didn't${adverb} ${verb}` : `${adverb.trim()} ${known.past}`.trim())
      : short ? `'ll${adverb} ${verb}`
      : `${no ? (will ? "will not" : "won't") : "will"}${adverb} ${verb}` };
  }],
  [DO_NOT, ({ do: word, short, adverb = "", verb }) => {
    const known = VERBS.get(verb);
    const past = /^did$/i.test(word);
    // "did not" doesn't tell whether it's do or does; the words before it do.
    return known && { past, negative: true, say: (then, no, who) => {
      const one = past ? !isPlural(who) : /^does$/i.test(word);
      const not = short ? "n't" : " not";
      return no ? `${then ? "did" : one ? "does" : "do"}${not}${adverb} ${verb}`
        : `${adverb.trim()} ${then ? known.past : one ? known.does : known.base}`.trim();
    } };
  }],
  [DID_YOU, ({ do: word, who }) => ({
    past: /^did$/i.test(word), negative: false, say: (then) => `${then ? "did" : isPlural(who) ? "do" : "does"} ${who} `,
  })],
  [PLAIN, ({ who, adverb = "", verb }, { 0: found, input }) => {
    const past = PASTS.get(verb);
    const known = past ?? (isPlural(who) ? VERBS : DOES).get(verb);
    const one = !isPlural(who);
    return known && !isHelping(verb, input.slice(found.length)) && { past: Boolean(past), negative: false, say: (then, no) =>
      no ? `${who} ${then ? "didn't" : one ? "doesn't" : "don't"}${adverb} ${known.base}`
      : `${who}${adverb} ${then ? known.past : one ? known.does : known.base}` };
  }],
];

/** The first verb that can change: what it says now, and the sentence with it said otherwise. */
function verbIn(english) {
  const found = WAYS.map(([pattern, read]) => [english.match(pattern), read])
    .filter(([match]) => match)
    .sort(([a], [b]) => a.index - b.index)
    .map(([match, read]) => [match, read(match.groups, match)])
    .find(([, verb]) => verb);
  if (!found) return null;
  const [match, { past, negative, say }] = found;
  const before = english.slice(0, match.index);
  const after = english.slice(match.index + match[0].length);
  const start = before ? (text) => text : (text) => capital(text, match[0]);
  return { past, negative, after, say: (then, no) => before + start(say(then, no, before.trim())) + after };
}

/** Another verb that would have to change along. The word after "was" can be part of it: "was made to wait". */
const hasMore = ({ after }) => Boolean(verbIn(after)) || after.split(/[^\w']+/).slice(2).some((word) => PASTS.has(word));

/**
 * What the sentence would mean in another tense, or with or without "not". Each is only changed when the Japanese ends the
 * way the English says it: 疲れた is "I'm tired", so "I was tired" would be right as well.
 */
export function nearMeanings(japanese, english) {
  const text = english.replace(/’/g, "'");
  const ends = ending(japanese);
  const verb = !ends || NO_CHANGE.test(text) ? null : verbIn(text);
  if (!verb) return [];
  const isQuestion = text.includes("?"); // "Isn't it tall?" asks the same as "Is it tall?"
  const more = hasMore(verb); // changing the tense of one verb and not the other sounds wrong
  if (/, \w.*\band\b/i.test(verb.after) || (more && /\b(?:and|but)\b/i.test(verb.after))) return [];
  const tense = ends.past === verb.past && !more && !SAYS_WHEN.test(text);
  const not = ends.negative === verb.negative && !isQuestion && !(verb.negative ? NEEDS_NOT : NEEDS_YES).test(text);
  const { past, negative, say } = verb;
  return [tense && say(!past, negative), not && say(past, !negative), tense && not && say(!past, !negative)].filter(Boolean);
}

/* ---------- telling whether two sentences mean the same ---------- */

/**
 * To compare sentences by: without notes in brackets, punctuation and articles, the time at the end, and
 * "no time so didn't go" as "didn't go because no time".
 */
export const plainEnglish = (english) =>
  english.toLowerCase().replace(/^((?:next|last) \w+|\w+day), (.*?)[.!?]*$/, "$2 $1").replace(/’/g, "'").replace(/\([^)]*\)/g, "")
    .replace(/^(.+) so (?!that\b)(.+?)[.!?]*$/, "$2 because $1").replace(/\b(?:an?|the)\b/g, "").replace(/[^\p{L}\p{N}'[\] ]/gu, " ").replace(/\s+/g, " ").trim();

// Japanese often leaves out who it's about, so "he went" and "I went" can be the same sentence.
const SMALL_WORDS = new Set(`a an the am is are was were be been do does did will i you he she it we they me him her us them my your his
  its our their that this one person thing because so of to in at on for and not no i'm you're he's she's it's we're they're that's there there's i'll
  don't doesn't didn't isn't aren't wasn't weren't won't can't couldn't`.split(/\s+/));

/** The words that carry the meaning, in dictionary form. */
export function mainWords(english) {
  const words = plainEnglish(english).split(" ").filter((word) => word && !SMALL_WORDS.has(word));
  return new Set(words.map((word) => (PASTS.get(word) ?? DOES.get(word))?.base ?? word.replace(/(?<=[^s]{2})s$/, "")));
}

export const isNegative = (english) => /\bnot?\b|n't\b|cannot/i.test(english);
export const isPast = (english) => plainEnglish(english).split(" ").some((word) => /^(?:was|were|wasn't|weren't|did|didn't|could|couldn't)$/.test(word) || PASTS.has(word));

const isSame = (a, b) => a.size === b.size && [...a].every((part) => b.has(part));
/** Kanji and katakana: 日本に行った and 日本へ行った have the same. */
const mainLetters = (japanese) => new Set(japanese.match(/[\u30a1-\u30fa\u3400-\u9fff]/g));

/** Whether two Japanese sentences only differ in their hiragana, which is where the grammar is. */
export function hasSameWords(a, b) {
  const [ours, theirs] = [a, b].map(mainLetters);
  return ours.size > 0 && isSame(ours, theirs);
}

/** Whether one could be translated as the other. Both are { sentence, translation }. Says yes when in doubt. */
export function couldMeanTheSame(a, b) {
  const [end, otherEnd] = [a, b].map((s) => ending(s.sentence));
  if (hasSameWords(a.sentence, b.sentence) && end && otherEnd) return end.past === otherEnd.past && end.negative === otherEnd.negative;
  return isSame(mainWords(a.translation), mainWords(b.translation))
    && isNegative(a.translation) === isNegative(b.translation) && isPast(a.translation) === isPast(b.translation);
}
