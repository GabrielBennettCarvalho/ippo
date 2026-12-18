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
 * A few example sentences to read aloud: from cards reviewed today if there are
 * any, otherwise from any card already in review. Picks a field whose name
 * says "sentence"; falls back to any longer field that contains Japanese.
 */
export async function sentencesToSpeak(deck, count = 3) {
  let ids = await invoke("findCards", { query: `${quote(deck)} rated:1` });
  if (ids.length < count) ids = await invoke("findCards", { query: `${quote(deck)} is:review` });
  if (!ids.length) return [];
  const cards = await invoke("cardsInfo", { cards: shuffle(ids).slice(0, 25) });

  const out = [];
  const seen = new Set();
  for (const card of cards) {
    const fields = Object.entries(card.fields).map(([name, f]) => [name, clean(f.value)]);
    const named = fields.find(([n, v]) => /sentence|例文/i.test(n) && !/meaning|english|translation|audio|reading|furigana|kana/i.test(n) && HAS_JAPANESE.test(v));
    const any = fields.find(([, v]) => HAS_JAPANESE.test(v) && v.length >= 6);
    const jp = (named || any)?.[1];
    if (!jp || seen.has(jp)) continue;
    const isMeaning = ([n, v]) => /meaning|english|translation/i.test(n) && v && !HAS_JAPANESE.test(v);
    const meaning =
      (named && fields.find((f) => /sentence|例文/i.test(f[0]) && isMeaning(f))?.[1]) ||
      fields.find(isMeaning)?.[1] ||
      "";
    seen.add(jp);
    out.push({ jp, meaning });
    if (out.length === count) break;
  }
  return out;
}
