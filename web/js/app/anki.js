// What ippo knows about your deck, and asking Anki for it.
import { dateKey } from "../domain/session.js";

/** The chosen deck if Anki still has it, else the only real one there is. */
function likelyDeck(chosen, decks) {
  if (decks.includes(chosen)) return chosen;
  const real = decks.filter((d) => d !== "Default" && !d.includes("::"));
  return real.length === 1 ? real[0] : chosen;
}

/** cards: io/anki.js */
export function createAnki({ state, ui, now, update }, cards) {
  /** Kept, so the roadmap still shows it when Anki is closed. */
  async function countKnown() {
    const { deck } = state.settings;
    if (!deck) return;
    try {
      const known = await cards.knownCards(deck);
      update(() => {
        state.known = known;
        state.knownOn[dateKey(now())] = known;
      });
    } catch {}
  }

  async function refresh({ connect = false } = {}) {
    const connecting = connect || ui.anki.status !== "ok";
    if (connecting) {
      const status = await cards.connect();
      if (status !== "ok") return update(() => (ui.anki.status = status));
      const decks = await cards.deckNames().catch(() => []);
      update(() => {
        ui.anki.decks = decks;
        state.settings.deck = likelyDeck(state.settings.deck, decks);
      });
    }
    const { deck } = state.settings;
    try {
      const reviewed = await cards.reviewedToday();
      const due = deck ? await cards.deckDue(deck) : null;
      if (connecting) await countKnown();
      const news = { status: "ok", reviewed, due };
      const same = Object.keys(news).every((k) => JSON.stringify(ui.anki[k]) === JSON.stringify(news[k]));
      if (!same) update(() => Object.assign(ui.anki, news)); // asked every few seconds, so only draw news
    } catch {
      update(() => (ui.anki.status = "offline"));
    }
  }

  return {
    refresh,
    countKnown: () => ui.anki.status === "ok" && countKnown(),
    openReviews: () => cards.openReviews(state.settings.deck).catch(() => {}),
    async chooseDeck(deck) {
      update(() => {
        state.settings.deck = deck;
        ui.anki.due = null;
      });
      if (ui.anki.status === "ok") await countKnown();
      await refresh();
    },
  };
}
