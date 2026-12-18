// Talks to Anki through the AnkiConnect add-on (it listens on 127.0.0.1:8765).
const ENDPOINT = "http://127.0.0.1:8765";

async function invoke(action, params = {}) {
  // No Content-Type header on purpose: a plain-text body is a "simple" request,
  // so the browser skips the CORS preflight. AnkiConnect parses it as JSON anyway.
  const res = await fetch(ENDPOINT, {
    method: "POST",
    body: JSON.stringify({ action, version: 6, params }),
  });
  const data = await res.json();
  if (data.error) throw new Error(data.error);
  return data.result;
}

const quote = (deck) => `"deck:${deck.replace(/"/g, '\\"')}"`;

/** Asks Anki to trust this page. The first time, Anki shows a dialog to allow it. */
export async function connect() {
  try {
    const result = await invoke("requestPermission");
    return result.permission === "granted" ? "ok" : "denied";
  } catch {
    return "offline";
  }
}

export const deckNames = () => invoke("deckNames");
export const reviewedToday = () => invoke("getNumCardsReviewedToday");
/** How many of the deck's cards you have started learning. */
export const studiedCards = (deck) => invoke("findCards", { query: `${quote(deck)} -is:new` }).then((ids) => ids.length);
export const openReviews = (deck) => invoke("guiDeckReview", { name: deck });

/** Due counts for one deck (including its subdecks). */
export async function deckDue(deck) {
  const stats = await invoke("getDeckStats", { decks: [deck] });
  const s = Object.values(stats)[0];
  if (!s) return null;
  return { review: s.review_count, learn: s.learn_count, fresh: s.new_count };
}

const HAS_JAPANESE = /[぀-ヿ㐀-鿿]/;

function clean(html) {
  const doc = new DOMParser().parseFromString(
    String(html).replace(/\[sound:[^\]]*\]/g, ""),
    "text/html",
  );
  doc.querySelectorAll("rt, rp, script, style").forEach((el) => el.remove());
  return doc.body.textContent
    .replace(/\[[^\]]*\]/g, "") // furigana written as 漢字[かんじ]
    .replace(/\s+/g, " ")
    .trim();
}

function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/**
 * A few words to build new sentences with: from cards reviewed today if there are
 * enough, otherwise from any card already studied. Picks the field named like
 * "Word" or "Vocabulary"; falls back to the shortest field that contains Japanese.
 */
export async function wordsToUse(deck, count = 3) {
  let ids = await invoke("findCards", { query: `${quote(deck)} rated:1` });
  if (ids.length < count) ids = await invoke("findCards", { query: `${quote(deck)} -is:new` });
  if (!ids.length) return [];
  const cards = await invoke("cardsInfo", { cards: shuffle(ids).slice(0, 25) });

  const out = [];
  const seen = new Set();
  for (const card of cards) {
    const fields = Object.entries(card.fields)
      .map(([name, f]) => [name, clean(f.value)])
      .filter(([, v]) => v);
    const japanese = fields.filter(([, v]) => HAS_JAPANESE.test(v));
    const named = japanese.find(
      ([n]) => /word|vocab|expression/i.test(n) && !/meaning|english|translation|audio|reading|furigana|kana|sentence|notes/i.test(n),
    );
    const word = (named || japanese.sort((a, b) => a[1].length - b[1].length)[0])?.[1];
    if (!word || seen.has(word)) continue;

    const meanings = fields.filter(([n, v]) => /meaning|english|translation/i.test(n) && !HAS_JAPANESE.test(v));
    const meaning = (meanings.find(([n]) => !/sentence/i.test(n)) || [])[1] || "";
    const reading = fields.find(([n, v]) => /reading/i.test(n) && !/sentence/i.test(n) && v !== word)?.[1] || "";
    seen.add(word);
    out.push({ word, reading, meaning });
    if (out.length === count) break;
  }
  return out;
}
