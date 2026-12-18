// What ippo knows about your deck, and asking Anki for it.

/** The chosen deck if Anki still has it, else the only real one there is. */
function likelyDeck(chosen, decks) {
  if (decks.includes(chosen)) return chosen;
  const real = decks.filter((d) => d !== "Default" && !d.includes("::"));
  return real.length === 1 ? real[0] : chosen;
}

/** cards: io/anki.js */
export function createAnki({ state, ui, update }, cards) {
  /** Kept, so the roadmap still shows it when Anki is closed. */
  async function countKnown() {
    const { deck } = state.settings;
    if (!deck) return;
    try {
      const known = await cards.studiedCards(deck);
      update(() => (state.known = known));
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
      update(() => Object.assign(ui.anki, { status: "ok", reviewed, due }));
    } catch {
      update(() => (ui.anki.status = "offline"));
    }
  }

  async function loadWords() {
    update(() => (ui.anki.words = "loading"));
    if (ui.anki.status !== "ok") await refresh(); // Anki may have been opened since
    const { deck } = state.settings;
    const words = deck ? await cards.wordsToUse(deck).catch(() => []) : [];
    update(() => (ui.anki.words = words));
  }

  return {
    refresh,
    loadWords,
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
