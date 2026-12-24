// What the end of a sentence says: past or not, negative or not.

const AFTER = /[\s。．.！!？?…」）)]+$/; // punctuation
const PARTICLES = /(?:から|けど|よね|かな|[かよねわぞさ])$/;
const EXPLAINING = /(?<=[ぁ-ん])な?(?:んだ|のだ|んです|のです|の)$/; // 行くんだ; in 飲んだ it's the verb itself
const LOOKS_NEGATIVE = /(?:少|危|汚|幼|切)ない$/;

/** { past, negative }, or null when it doesn't end in something that says so, like a noun or a request. */
export function ending(sentence) {
  let text = sentence.replace(AFTER, "").replace(PARTICLES, "").replace(EXPLAINING, "");
  if (/ません(?:でした)?$/.test(text)) return { past: text.endsWith("でした"), negative: true };
  if (/(?:まし|でし)た$/.test(text)) return { past: true, negative: /(?:ない|なかった)でした$/.test(text) };
  text = text.replace(/です$/, "");
  if (/なかった$/.test(text)) return { past: true, negative: true };
  if (/ない$/.test(text)) return { past: false, negative: !LOOKS_NEGATIVE.test(text) };
  if (/(?:た|んだ|[泳急脱騒注防稼]いだ)$/.test(text)) return { past: true, negative: false };
  // です was taken off above, so what's left before it can be anything.
  if (/[うくぐすつぬぶむるいだ]$/.test(text) || /です[かよねわ]*[\s。．.！!？?]*$/.test(sentence)) return { past: false, negative: false };
  return null;
}
