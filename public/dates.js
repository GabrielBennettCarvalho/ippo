// How dates are read. Alone, 金 is "money" and 月 is "moon"; in a date they are Friday
// and a month, and the days of the month have readings of their own.
const ONES = ["", "いち", "に", "さん", "し", "ご", "ろく", "しち", "はち", "く"];
const TENS = ["", "じゅう", "にじゅう", "さんじゅう"];
const SPECIAL_DAYS = {
  1: "ついたち", 2: "ふつか", 3: "みっか", 4: "よっか", 5: "いつか", 6: "むいか", 7: "なのか", 8: "ようか",
  9: "ここのか", 10: "とおか", 14: "じゅうよっか", 20: "はつか", 24: "にじゅうよっか",
};
const WEEKDAYS = [["日", "にち"], ["月", "げつ"], ["火", "か"], ["水", "すい"], ["木", "もく"], ["金", "きん"], ["土", "ど"]];

const number = (n) => TENS[Math.floor(n / 10)] + ONES[n % 10];

/** The parts of a date, each { text, word, reading, meaning }. */
export function dateParts(d) {
  const [month, day] = [d.getMonth() + 1, d.getDate()];
  const [kanji, sound] = WEEKDAYS[d.getDay()];
  const english = (options) => d.toLocaleString("en-US", options);
  return {
    month: { text: `${month}月`, word: `${month}月`, reading: `${number(month)}がつ`, meaning: english({ month: "long" }) },
    day: { text: `${day}日`, word: `${day}日`, reading: SPECIAL_DAYS[day] || `${number(day)}にち`, meaning: `day ${day} of the month` },
    weekday: { text: kanji, word: `${kanji}曜日`, reading: `${sound}ようび`, meaning: english({ weekday: "long" }) },
  };
}
