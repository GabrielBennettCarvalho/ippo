// Kana to romaji, spelled the way the kana are written (とうきょう → toukyou),
// so it helps you read the kana instead of hiding them.
const TABLE = {};
const row = (kana, sounds) => [...kana].forEach((k, i) => (TABLE[k] = sounds.split(" ")[i]));
row("あいうえお", "a i u e o");
row("かきくけこ", "ka ki ku ke ko");
row("がぎぐげご", "ga gi gu ge go");
row("さしすせそ", "sa shi su se so");
row("ざじずぜぞ", "za ji zu ze zo");
row("たちつてと", "ta chi tsu te to");
row("だぢづでど", "da ji zu de do");
row("なにぬねの", "na ni nu ne no");
row("はひふへほ", "ha hi fu he ho");
row("ばびぶべぼ", "ba bi bu be bo");
row("ぱぴぷぺぽ", "pa pi pu pe po");
row("まみむめも", "ma mi mu me mo");
row("やゆよ", "ya yu yo");
row("らりるれろ", "ra ri ru re ro");
row("わゐゑをん", "wa i e o n");
row("ぁぃぅぇぉゔ", "a i u e o vu");

const SMALL_Y = { ゃ: "a", ゅ: "u", ょ: "o" };
const SMALL_VOWEL = { ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o" };
// As particles these are said differently from how they're written.
const PARTICLES = { は: "wa", へ: "e", を: "o" };

const toHiragana = (s) => s.replace(/[\u30a1-\u30f6]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

/** The basic kana, for practice. Without を, which sounds like お. */
export const KANA = { hiragana: "あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわん" };
KANA.katakana = KANA.hiragana.replace(/./g, (c) => String.fromCharCode(c.charCodeAt(0) + 0x60));

/** The sound of one kana, は as ha. */
export const kanaSound = (kana) => TABLE[toHiragana(kana)];

/** Romaji for a kana reading, or "" if it still has kanji in it. */
export function romaji(kana) {
  if (PARTICLES[kana]) return PARTICLES[kana];
  const text = [...toHiragana(kana)];
  let out = "";
  let doubled = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const next = text[i + 1];
    let sound;
    if (c === "っ") {
      doubled = true;
      continue;
    } else if (c === "ー") {
      sound = out.match(/[aiueo]$/)?.[0] ?? "";
    } else if (TABLE[c] && SMALL_Y[next]) {
      const start = TABLE[c].slice(0, -1);
      sound = start + (/(sh|ch|j)$/.test(start) ? "" : "y") + SMALL_Y[next];
      i++;
    } else if (TABLE[c] && SMALL_VOWEL[next]) {
      // ファ → fa, ティ → ti, ウィ → wi, シェ → she
      sound = (c === "う" ? "w" : TABLE[c].slice(0, -1)) + SMALL_VOWEL[next];
      i++;
    } else if (TABLE[c]) {
      sound = TABLE[c];
      if (c === "ん" && /^[あいうえおやゆよ]/.test(next ?? "")) sound = "n'";
    } else if (/[\u3400-\u9fff]/.test(c)) {
      return "";
    } else {
      sound = c;
    }
    if (doubled) {
      sound = (sound.startsWith("ch") ? "t" : sound[0] ?? "") + sound;
      doubled = false;
    }
    out += sound;
  }
  return out;
}

/** Romaji without the differences people type: toukyou, tōkyō and tokyo are the same. */
export const plainRomaji = (s) =>
  s.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f' -]/g, "").replace(/ou/g, "o").replace(/([aiueo])\1+/g, "$1");
