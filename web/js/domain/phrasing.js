// A Japanese sentence with the same words that says something else: ボブもする next to ボブはする and ボブも食べる.
// Knowing one word isn't enough to tell them apart, it takes the particle or the ending.
import { predicate } from "./japanese/predicate.js";
import { isNegative, isPast, plainEnglish } from "./meaning.js";

/** The lesson that teaches each, by its number in the lesson list: nothing is asked before you could know it. */
export const TAUGHT = { particles: 5, verbs: 7, negativeVerbs: 8, pastVerbs: 9, verbParticles: 10 };

const NOUN = "[おご]?[\\u30a1-\\u30fc\\u3400-\\u9fff々]+";
const TOPIC = new RegExp(`^((?:(?:うん|ううん)、)?(?:でも)?(?:[このそあ]の)?(?:${NOUN}の)*${NOUN})([はがも])(?![はがも]|おろか)`);
const OBJECT = new RegExp(`(${NOUN})を`);
const PLACE = new RegExp(`(${NOUN})([にへ]|で(?!き))(?=行|来|くる|きた|帰|いる|いた|いな|ある|あっ|食|見|会)`);
const TO_PLACE = /(日本|アメリカ|学校|大学|家|部屋|図書館|公園|海外|デパート|銀行|食堂)([にへ])(?=行|来|くる|きた|帰)/;
const NOT_A_THING = /[誰何]|(?:本当|他|一緒|先|特|全部|一番|一人|見|観|[0-9０-９]キロ)$/;

const SOMEBODY = /^((?:ボブ|アリス|ジム|トム|ジョン|私|友達|先生|猫)[はがも])([^、]+)$/;

const ALSO = /\b(?:also|too|either|even|still|and)\b/;
const SAYS_WHEN = /昨日|先週|去年|明日|来週|来年|今度|さっき|昔|前から|最近|今(?!日)/;
// The end can't become past, or stop being it, on its own: 行くなら行く, 飲んだけど寝た, 見ていい？
const KEEPS_TENSE = /なら(?![なずぬ])|[ただ]ら|[えけげせてねべめれ]ば|ないと|[ただ](?:けど|が|のに)、|[てで](?:いい|よかった)/;
const GOES_WITH_NOT = /しか|全然|あまり|あんまり|まだ|もう|ても|でも|[誰何]も|どこ(?:に)?も|(?:なら|なり|いけ|しれ)(?:ない|ません)|失礼|わけ|はず|さえ|すら|ことでは|うん、|はい、/;

/** The same with another ending. */
function endings(sentence, english, lesson) {
  const end = predicate(sentence);
  if (!end) return [];
  const { past, negative, say, kind } = end;
  const isVerb = kind === "verb";
  // The English has to say what the ending says: 疲れた is "I'm tired", so 疲れる would be hard to call wrong.
  const agrees = isPast(english) === past && (past || !/\w{2}ed\b/.test(english));
  const tense = agrees && !SAYS_WHEN.test(sentence) && !KEEPS_TENSE.test(sentence) && !(isVerb && lesson < TAUGHT.pastVerbs);
  const isQuestion = /[？?]|か。?$/.test(sentence); // 行かない？ asks the same as 行く？
  const not = isNegative(english) === negative && !isQuestion && !GOES_WITH_NOT.test(sentence) && !(isVerb && lesson < TAUGHT.negativeVerbs);
  return [tense && say(!past, negative), not && say(past, !negative), tense && not && say(!past, !negative)].filter(Boolean);
}

/** The same with another particle. */
function particles(sentence, english, lesson) {
  if (lesson < TAUGHT.particles) return [];
  const means = plainEnglish(english);
  const swap = (pattern, to) => sentence.replace(pattern, (_, noun, old) => noun + to(old));
  const found = [];
  const [, topic, particle] = sentence.match(TOPIC) ?? [];
  const alone = !/も|[誰何]|どこ|どう|どちら/.test(sentence) && !ALSO.test(means); // ボブも only once, and never when it already says "also"
  if (topic && !NOT_A_THING.test(topic)) {
    if (particle !== "も" && alone) found.push(swap(TOPIC, () => "も"));
    if (particle === "も" && /\b(?:also|too|either)\b/.test(means)) found.push(swap(TOPIC, () => "は"));
    // は and が often translate the same, so only where the English tells them apart.
    if (particle === "は" && SOMEBODY.test(sentence) && /^as for /.test(means)) found.push(swap(TOPIC, () => "が"));
    if (particle === "が" && /\bis one (?:that|who)\b/.test(means)) found.push(swap(TOPIC, () => "は"));
  }
  if (lesson < TAUGHT.verbParticles) return found;
  const thing = (pattern) => sentence.match(pattern) && !NOT_A_THING.test(sentence.match(pattern)[1]);
  if (alone && thing(OBJECT)) found.push(swap(OBJECT, () => "も"));
  if (alone && thing(PLACE)) found.push(swap(PLACE, (old) => `${old}も`));
  if (!/\bfrom\b/.test(means) && thing(TO_PLACE)) found.push(swap(TO_PLACE, () => "から"));
  return found;
}

/** The same somebody doing what somebody else does in the lesson. */
function others(sentence, sentences) {
  const [, who, does] = sentence.match(SOMEBODY) ?? [];
  if (!who || predicate(sentence)?.before !== who) return [];
  return sentences.map((other) => other.match(SOMEBODY))
    .filter((match) => match && match[2] !== does && predicate(match[0])?.kind === "verb" && predicate(match[0]).before === match[1])
    .map((match) => who + match[2]);
}

/**
 * What could be mistaken for it, in groups by what's different: [ending, particle, who does what].
 * sentences: the lesson's, to borrow from. lesson: its number, so nothing comes up that wasn't taught yet.
 */
export const nearSentences = (sentence, english, sentences, lesson) =>
  [endings(sentence, english, lesson), particles(sentence, english, lesson), others(sentence, sentences)]
    .map((group) => [...new Set(group)].filter((other) => other !== sentence));
