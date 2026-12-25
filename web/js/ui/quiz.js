// One question of a lesson's test, or how it went, in a session or on its own screen.
import { LESSONS } from "../../data/guide/index.js";
import { isOver, missedQuestions } from "../domain/check.js";
import { kanaOf, statusOf } from "../domain/progress.js";
import { button, knowsKana, textButton } from "./components.js";
import { esc } from "./html.js";

/**
 * Options to pick from. Once picked, the right one shows, and the wrong one if that was yours.
 * They stop being buttons then, so a click on a word looks it up.
 */
export function optionList(action, { options, right }, picked) {
  const look = (i) => (i === right ? "right" : i === picked ? "wrong" : "");
  const option = (o, i) =>
    picked == null
      ? `<button class="option" data-action="${action}" data-i="${i}">${o}</button>`
      : `<div class="option ${look(i)}">${o}</div>`;
  return `<div class="options">${options.map(option).join("")}</div>`;
}

/** What a reply answers. */
const linesBefore = (lines) =>
  lines?.length ? `<div class="before">${lines.map(([ja, en]) => `<p><span class="jp">「${esc(ja)}」</span><small>${esc(en)}</small></p>`).join("")}</div>` : "";

const nameOf = ({ practice }) => (practice ? "Practice" : "Test");

const title = (check, where) =>
  `<p class="lesson"><span class="muted">${where}</span><strong>${esc(LESSONS[check.lesson].title)}</strong></p>`;

/** What went wrong: the question, what you picked if there was a choice, and the right answer. */
export function missedList(questions) {
  const line = (look, label, text) => `<p class="${look}"><small>${label}</small><span class="jp">${text}</span></p>`;
  const item = ({ ask, before, options, right, picked, answer }) => `<li>
      ${linesBefore(before)}
      <p class="asked">${esc(ask)}</p>
      ${options && picked != null ? line("wrong", "You picked", options[picked]) : ""}
      ${line("right", "Right answer", options ? options[right] : answer)}</li>`;
  return questions.length ? `<h2>What you missed</h2><ul class="missed">${questions.map(item).join("")}</ul>` : "";
}

function result(state, check) {
  const { lesson, questions, missed, practice, read } = check;
  const right = `${questions.length - missed.length} of ${questions.length} right`;
  const inSession = state.current?.check === check;
  const onward = inSession ? button("leave-check", "Go on") : read ? button("next-lesson", "Next lesson") : button("leave-check", "Home");
  const home = !inSession && read ? textButton("leave-check", "Home") : "";
  const status = statusOf(state, LESSONS, lesson);
  if (practice || missed.length) {
    const comesBack = !practice && status !== "new" && !state.already.includes(lesson);
    return `${title(check, nameOf(check))}
      <p class="ask">${right}.</p>
      ${comesBack ? `<p class="hint">${missed.length === 1 ? "The one you missed comes" : `The ${missed.length} you missed come`} back tomorrow.</p>` : ""}
      ${missedList(missedQuestions(check))}
      <div class="row">${onward}${button("again", "Practice again", "ghost")}${home}</div>`;
  }
  const learned = status === "learned";
  return `${title(check, nameOf(check))}
    <p class="ask">${right}. <span class="tag ok">${learned ? "Learned" : "Passed"}</span></p>
    ${learned ? "" : `<p class="hint">Pass it once more on another day and the lesson counts as learned.</p>`}
    <div class="row">${onward}${home}</div>`;
}

export function quiz(state, check) {
  if (isOver(check)) return `<section class="quiz">${result(state, check)}</section>`;
  const { questions, at, shown, picked } = check;
  const q = questions[at];
  const isKana = kanaOf(LESSONS[check.lesson]);
  const last = at + 1 === questions.length;
  const canSkip = isKana && state.current?.check !== check;
  const onward = shown ? button("next-question", last ? "See how it went" : "Next") : textButton("later", "Later");
  return `
    <section class="quiz">
      ${title(check, `${nameOf(check)} · ${at + 1} of ${questions.length}`)}
      ${linesBefore(q.before)}
      ${
        q.options
          ? `<p class="${isKana ? "big-kana jp" : "ask"}">${isKana ? q.ask : `Which one means this?<br>${esc(q.ask)}`}</p>
             ${optionList("choose", q, shown ? picked : null)}
             <div class="row">${onward}${canSkip ? knowsKana(isKana) : ""}</div>`
          : `<p class="ask">${esc(q.ask)}</p>
             ${
               shown
                 ? `<p class="answer jp">${q.answer}</p>
                    <div class="row">${button("got-it", "Got it")}${button("not-yet", "Not yet", "ghost")}</div>`
                 : `<p class="hint">Say it in Japanese. Close counts, and you can look up words in the box at the top.</p>
                    <div class="row">${button("reveal", "Show answer")}${textButton("later", "Later")}</div>`
             }`
      }
    </section>`;
}
