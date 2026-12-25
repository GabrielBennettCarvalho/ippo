// What a sentence ends in, said in the four ways: 高い, 高くない, 高かった, 高くなかった.
// Only words listed here, since 帰る and 変える can't be told apart by how they look.

const list = (text) => text.trim().split(/\s+/);

const GODAN = { う: "わいっ", く: "かきい", ぐ: "がぎい", す: "さしし", つ: "たちっ", ぬ: "なにん", ぶ: "ばびん", む: "まみん", る: "らりっ" };
const VOICED = "ぐぬぶむ"; // 泳いだ, 飲んだ
const FIVE = list(`買う 会う 言う 習う 使う 歌う 洗う 思う 違う 手伝う もらう 行く 書く 聞く 歩く 着く 働く 開く 空く 泣く 弾く つく いく おく 泳ぐ 急ぐ 脱ぐ
  話す 消す 返す 出す 貸す 探す 押す 待つ 持つ 勝つ 立つ 死ぬ 遊ぶ 呼ぶ 飛ぶ 選ぶ 運ぶ 飲む 読む 休む 住む 頼む 盗む
  帰る 走る 入る 切る 座る 作る 乗る 取る 送る 売る 降る 登る 終わる 分かる 変わる 始まる 止まる 太る 頑張る 撮る なる やる`);
const ONE = list(`食べる 見る 観る 寝る 起きる 着る 借りる 降りる 出る 開ける 閉める 始める やめる 辞める 止める 忘れる 覚える 教える 考える 答える
  見える 聞こえる 消える 見せる 出かける 痩せる 落ちる 決める 変える 疲れる 遅れる 壊れる 晴れる 生まれる 入れる くれる あげる つける できる 出来る
  書ける 行ける 会える 使える 買える 読める 飲める 持てる 弾ける 話せる 登れる 信じられる ありえる られる される させる 言われる いる てる`);
const ADJECTIVES = list(`高い 安い 大きい 小さい 新しい 古い 長い 短い 早い 速い 遅い 暑い 寒い 熱い 冷たい 重い 軽い 強い 弱い 若い 赤い 青い 白い 黒い
  面白い おもしろい おいしい 美味しい まずい 忙しい 楽しい 難しい 易しい 優しい 悪い 近い 遠い 広い 狭い 暗い 明るい 辛い 甘い 欲しい ほしい うるさい かわいい たい にくい やすい`);

/** Every way to write an ending → [the four ways, which one it is]. The four: now, not now, past, not past. */
const FORMS = new Map();
function add(...ways) {
  ways.forEach((way, i) => FORMS.has(way) || FORMS.set(way, { ways, i }));
}
const polite = (stem) => add(`${stem}ます`, `${stem}ません`, `${stem}ました`, `${stem}ませんでした`);
function addVerb(word, no, stem, past) {
  add(word, `${no}ない`, past, `${no}なかった`);
  polite(stem);
}

for (const word of FIVE) {
  const root = word.slice(0, -1);
  const last = word.at(-1);
  const [a, i, short] = GODAN[last];
  addVerb(word, root + a, root + i, /[行い]く$/.test(word) ? `${root}った` : root + short + (VOICED.includes(last) ? "だ" : "た"));
}
for (const word of ONE) {
  const root = word.slice(0, -1);
  addVerb(word, root, root, `${root}た`);
}
addVerb("する", "し", "し", "した");
addVerb("くる", "こ", "き", "きた");
addVerb("来る", "来", "来", "来た");
add("ある", "ない", "あった", "なかった");
polite("あり");
for (const word of [...ADJECTIVES, "いい", "よい"]) {
  const root = word === "いい" ? "よ" : word.slice(0, -1);
  const ways = [word, `${root}くない`, `${root}かった`, `${root}くなかった`];
  add(...ways);
  add(...ways.map((way) => `${way}です`));
}
const LONGEST = Math.max(...[...FORMS.keys()].map((form) => form.length));

const NOUN_WAYS = [["だ", "じゃない", "だった", "じゃなかった"], ["です", "じゃないです", "でした", "じゃなかったです"],
  ["です", "じゃありません", "でした", "じゃありませんでした"]];
const NOUN = /(?:[\u30a1-\u30fc\u3400-\u9fff々]|好き|きれい|嫌い)$/;
const NO_NOUN = /[誰何訳事]$/;

const KANA_START = /^[ぁ-ん]/;
/** Whether the ending is a word of its own there, and not the rest of a longer one: する in 話する, いる in 用いる. */
function standsAlone(before, form) {
  if (!KANA_START.test(form)) return true;
  if (/^(?:する|し[たなま])/.test(form)) return /(?:^|[はがもをにとり、く]|[ァ-ー]|[\u3400-\u9fff]{2})$/.test(before);
  if (/^(?:た[いくか])/.test(form)) return /[^み]$/.test(before); // 食べたい, not みたい
  if (/^(?:にく|やす)/.test(form)) return before !== "";
  if (/^(?:て|られ|され|させ)/.test(form)) return before !== "";
  if (/^(?:あ[るっり]|な[いか])/.test(form)) return /(?:^|[はがもに、])$/.test(before);
  return /(?:^|[はがもをにへてで、く])$/.test(before);
}

const END = /[\s。．.！!？?…]*$/;
const TAILS = /(?:かもしれ(?:ない|ません)|(?:ん)?(?:でしょう|だろう)か?|らしい(?:です)?|んだって|(?:んです|んだ|の)?(?:よね|よ|ね|けど|から|か)|んです|んだ|の)$/; // 行くんだよ

function read(text) {
  for (let length = Math.min(LONGEST, text.length); length > 0; length--) {
    const form = text.slice(-length);
    const before = text.slice(0, -length);
    const found = FORMS.get(form);
    if (found && standsAlone(before, form)) return { before, ...found, kind: found.ways[1].includes("くな") ? "adjective" : "verb" };
  }
  for (const ways of NOUN_WAYS)
    for (const i of [3, 2, 1, 0]) {
      const before = text.slice(0, -ways[i].length);
      if (text.endsWith(ways[i]) && NOUN.test(before) && !NO_NOUN.test(before)) return { before, ways, i, kind: "noun" };
    }
  return NOUN.test(text) && !NO_NOUN.test(text) ? { before: text, ways: ["", ...NOUN_WAYS[0].slice(1)], i: 0, kind: "noun" } : null;
}

/** { past, negative, kind, say(past, negative) }, or null when it ends in something not known here. */
export function predicate(sentence) {
  const mark = sentence.match(END)[0];
  const text = sentence.slice(0, sentence.length - mark.length);
  const tail = text.match(TAILS)?.[0] ?? "";
  // 飲んだ is a verb and 行くんだ isn't, so the whole text goes first. A bare noun can't have a tail: ジムの.
  const whole = read(text);
  const inner = tail && (!whole || whole.kind === "noun") ? read(text.slice(0, -tail.length)) : null;
  const useInner = inner && (inner.kind !== "noun" || (inner.ways[inner.i] && !/^(?:ん|の|で|だ)/.test(tail)));
  const found = useInner ? inner : whole;
  if (!found) return null;
  const { before, ways, i, kind } = found;
  return { past: i > 1, negative: i % 2 === 1, kind, before,
    say: (past, negative) => before + ways[(past ? 2 : 0) + (negative ? 1 : 0)] + (useInner ? tail : "") + mark };
}
