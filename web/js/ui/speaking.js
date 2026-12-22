// One sentence to say out loud. How much you do yourself grows with the chapter you're in.
import { LESSONS } from "../../data/guide/index.js";
import { CHAPTERS, chapterNow } from "../domain/progress.js";
import { lessonToUse } from "../domain/reading.js";
import { romajiOf } from "../domain/words.js";
import { button, textButton } from "./components.js";
import { esc } from "./html.js";
import { optionList } from "./quiz.js";

function word(card, settings) {
  if (!card.word) return "";
  const latin = romajiOf(card, settings);
  const romaji = latin ? `<span class="romaji">${esc(latin)}</span>` : "";
  return `<p class="say-word"><b class="jp">${esc(card.word)}</b><span class="jp">${esc(card.reading)}</span>${romaji}<span>${esc(card.meaning)}</span></p>`;
}

const verdict = ({ picked, right, options }) =>
  picked === right ? `<p><span class="tag ok">Right</span></p>` : `<p><span class="tag">Not quite</span> You picked “${esc(options[picked])}”</p>`;

function sentence({ sentence, target, kana, translation }) {
  const text = esc(sentence);
  return `
    <p class="say jp">${target ? text.replace(esc(target), (t) => `<mark>${t}</mark>`) : text}</p>
    ${kana && kana !== sentence ? `<p class="say-kana jp">${esc(kana)}</p>` : ""}
    <p class="say-meaning">${esc(translation)}</p>`;
}

// title: on today's list and the roadmap. ask: before you see the sentence, with show for the button that
// shows it. then: once you see it. A stage without ask shows it right away.
const STAGES = {
  repeat: {
    title: "Listen and repeat",
    // Without a voice you read it instead of hearing it.
    ask: ({ audio, sentence, options, right }) => `
      ${audio ? "" : `<p class="say jp">${esc(sentence)}</p>`}
      <p class="hint">${audio ? "Listen. " : ""}What do you understand?</p>
      ${optionList("understand", { options: options.map(esc), right }, null)}`,
    then: ({ audio }) => (audio ? "Play it again and say it together with the voice." : "Read it out loud a few times."),
  },
  recall: {
    title: "Say sentences from memory",
    ask: (card) => `<p class="say-meaning">${esc(card.translation)}</p><p class="hint">Say it in Japanese, or as much of it as you remember.</p>`,
    show: "Show the sentence",
    then: ({ audio }) => (audio ? "Say it once more, together with the voice." : "Say it once more."),
  },
  swap: {
    title: "Change sentences you know",
    then: () => "Say it, then change one part: who, what or when.",
  },
  own: {
    title: "Make your own sentences",
    ask(card, state) {
      const lesson = lessonToUse(state, LESSONS);
      return card.word ? `<p class="hint">Say a sentence of your own with this word.${lesson ? ` Try to use: <em>${esc(lesson.title)}</em>` : ""}</p>` : "";
    },
    show: "Show an example",
    then: () => "Say yours once more.",
  },
};

const stageNow = (state) => STAGES[CHAPTERS[chapterNow(state, LESSONS)].speaking];

export const speakingTitle = (state) => stageNow(state).title;
export const speakingIn = (chapter) => STAGES[chapter.speaking].title;

export function speakCard({ state, ui }) {
  const { cards, at, shown, done } = ui.speaking ?? {};
  if (done) return `<div class="row">${button("speak", "3 more sentences")}${textButton("to-list", "Home")}</div>`;
  if (!cards) return `<p class="muted">…</p>`;
  if (!cards.length)
    return `<p>ippo takes sentences from Anki cards you know, or from lessons you've read. Open Anki and try again.</p>
      <div class="row">${button("speak", "Try again")}</div>`;
  const card = cards[at];
  const stage = stageNow(state);
  const ask = shown ? "" : stage.ask?.(card, state);
  const listen = card.audio ? button("listen", "▶ Listen") : "";
  // While you're meant to come up with it yourself, hearing it would give it away.
  return `
    <section class="saying">
      <p class="muted">${at + 1} of ${cards.length}</p>
      ${stage === STAGES.repeat && ask ? "" : word(card, state.settings)}
      ${stage === STAGES.repeat && ask && listen ? `<div class="row">${listen}</div>` : ""}
      ${ask || `${shown && card.picked !== null ? verdict(card) : ""}${sentence(card)}<p class="hint">${stage.then(card)}</p>`}
      <div class="row">
        ${ask ? "" : listen}
        ${ask ? stage.show ? button("show-sentence", stage.show) : "" : button("next-sentence", at + 1 < cards.length ? "Next" : "Done", listen ? "ghost" : "primary")}
        ${ask && stage === STAGES.own ? button("next-sentence", at + 1 < cards.length ? "Next" : "Done", "ghost") : ""}
      </div>
    </section>`;
}
