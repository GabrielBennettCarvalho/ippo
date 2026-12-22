// Saying sentences out loud: which ones, and going through them.
import { LESSONS } from "../../data/guide/index.js";
import { choices } from "../domain/choices.js";
import { withoutTags } from "../domain/markup.js";
import { shuffle } from "../domain/random.js";

const SENTENCES = 3;
const NO_CARD = { word: "", reading: "", meaning: "", kana: "", target: "", audio: "" }; // what only Anki could say

/**
 * cards: io/anki.js. play: from io/sound.js. loadLesson: from io/data.js.
 * finishStep: ends the session's speaking step. today: app/today.js.
 */
export function createSpeaking({ state, ui, update }, { cards, play, loadLesson, finishStep, today, go }) {
  const current = () => ui.speaking?.cards[ui.speaking.at];

  /** Without Anki: example sentences from the last lesson you read that has some. Not replies, they make no sense alone. */
  async function fromLessons() {
    const lesson = LESSONS.findLastIndex((l, i) => i < state.grammarIndex && l.examples);
    if (lesson < 0) return [];
    const { examples } = await loadLesson(lesson);
    const standalone = examples.filter(([, , before]) => !before);
    return shuffle(standalone).map(([ja, en]) => ({ ...NO_CARD, sentence: withoutTags(ja), translation: en }));
  }

  const speaking = {
    async start() {
      const mine = { cards: null, at: 0, shown: false };
      update(() => (ui.speaking = mine));
      const { deck } = state.settings;
      let list = deck ? await cards.sentencesToSay(deck).catch(() => []) : [];
      if (!list.length) list = await fromLessons().catch(() => []);
      // What the others mean are the wrong answers to "What do you understand?"
      const meanings = list.map((c) => c.translation);
      const three = list.slice(0, SENTENCES).map((c) => ({ ...c, ...choices(c.translation, meanings), picked: null }));
      if (ui.speaking === mine) update(() => (mine.cards = three));
    },
    async listen() {
      const card = current();
      try {
        await play((card.url ??= await cards.sound(card.audio)));
      } catch {
        update(() => (card.audio = "")); // carry on without the voice
      }
    },
    /** Picks what you understood, which also shows the sentence. */
    understand: (option) =>
      update(() => {
        current().picked = option;
        ui.speaking.shown = true;
      }),
    show: () => update(() => (ui.speaking.shown = true)),
    next() {
      const { cards: list, at } = ui.speaking;
      if (at + 1 < list.length) return update(() => Object.assign(ui.speaking, { at: at + 1, shown: false }));
      if (ui.view === "session") {
        update(() => (ui.speaking = null));
        return finishStep("done");
      }
      const onList = today.has("speak");
      update(() => (ui.speaking = onList ? null : { done: true }));
      today.did("speak");
      if (onList) go("home");
    },
    /** The Speak screen: carry on, or begin with new sentences. */
    open: () => (ui.speaking && !ui.speaking.done) || speaking.start(),
  };
  return speaking;
}
