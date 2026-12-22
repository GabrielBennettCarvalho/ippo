// Talks to Anki through the AnkiConnect add-on (it listens on 127.0.0.1:8765).
import { isJapanese } from "../domain/japanese/text.js";
import { shuffle } from "../domain/random.js";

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
/** How many of the deck's cards you know well: the ones Anki calls mature, not seen again for three weeks or more. */
export const knownCards = (deck) => invoke("findCards", { query: `${quote(deck)} prop:ivl>=21` }).then((ids) => ids.length);
export const openReviews = (deck) => invoke("guiDeckReview", { name: deck });

/** Due counts for one deck (including its subdecks). */
export async function deckDue(deck) {
  const stats = await invoke("getDeckStats", { decks: [deck] });
  const s = Object.values(stats)[0];
  if (!s) return null;
  return { review: s.review_count, learn: s.learn_count, fresh: s.new_count };
}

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

/** Furigana written as 漢字[かんじ], read out: かんじ. */
const kanaOf = (html) => clean(String(html).replace(/ ?([^ >]+?)\[(?!sound:)(.+?)\]/g, "$2"));
const fileOf = (html) => String(html).match(/\[sound:([^\]]+)\]/)?.[1] ?? "";
const boldIn = (html) => new DOMParser().parseFromString(String(html), "text/html").querySelector("b, strong")?.textContent.trim() ?? "";

/** Finds the fields by name ("Sentence Meaning", "Word Reading"). Null for a card without a sentence. */
function sentenceCard(card) {
  const fields = Object.entries(card.fields).filter(([, f]) => f.value);
  const field = (is, not = /^$/) => fields.find(([name]) => is.test(name) && !not.test(name))?.[1].value ?? "";
  const extra = /meaning|english|translation|audio|reading|furigana|kana|notes|picture|image/i;
  const raw = field(/sentence/i, extra);
  const sentence = clean(raw);
  if (!isJapanese(sentence)) return null;
  return {
    word: clean(field(/word|vocab|expression/i, new RegExp(`sentence|${extra.source}`, "i"))),
    reading: clean(field(/(word|vocab|expression).*reading/i)),
    meaning: clean(field(/(word|vocab|expression).*(meaning|english|translation)/i)),
    sentence,
    target: boldIn(raw),
    kana: kanaOf(field(/sentence.*furigana/i)),
    translation: clean(field(/sentence.*(meaning|english|translation)/i)),
    audio: fileOf(field(/sentence.*audio/i)),
  };
}

/**
 * Sentences around words you know, shortest first: today's if there are enough, then any you remember,
 * then any you began.
 */
export async function sentencesToSay(deck, enough = 3) {
  for (const which of ["rated:1 prop:ivl>=7", "prop:ivl>=7", "-is:new"]) {
    const ids = await invoke("findCards", { query: `${quote(deck)} ${which}` });
    if (ids.length < enough && which !== "-is:new") continue;
    const cards = await invoke("cardsInfo", { cards: shuffle(ids).slice(0, 20) });
    const found = cards.map(sentenceCard).filter(Boolean);
    if (found.length >= enough || which === "-is:new") return found.sort((a, b) => a.sentence.length - b.sentence.length);
  }
}

/** A sound from Anki's collection, as an address the page can play. */
export async function sound(filename) {
  const data = await invoke("retrieveMediaFile", { filename });
  if (!data) throw new Error("no such sound");
  return `data:audio/mpeg;base64,${data}`;
}
