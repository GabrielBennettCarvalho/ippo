// One question of a lesson's test, or how it went, in a session or on its own screen.
import { LESSONS } from "../../data/guide/index.js";
import { isOver } from "../core/check.js";
import { kanaOf, statusOf } from "../core/progress.js";
import { button, knowsKana, textButton } from "./components.js";
import { esc } from "./html.js";

/** Options to pick from. Once picked, the right one shows, and the wrong one if that was yours. */
export function optionList(action, { options, right }, picked) {
  const look = (i) => (picked == null ? "" : i === right ? "right" : i === picked ? "wrong" : "");
  return `<div class="options">${options
    .map((o, i) => `<button class="option ${look(i)}" data-action="${action}" data-i="${i}" ${picked == null ? "" : "disabled"}>${o}</button>`)
    .join("")}</div>`;
}

const title = (check, where) =>
  `<p class="lesson"><span class="muted">${where}</span><strong>${esc(LESSONS[check.lesson].title)}</strong></p>`;

function result(state, check) {
  const { lesson, questions, missed, read } = check;
  const right = `${questions.length - missed} of ${questions.length} right`;
  const inSession = state.current?.check === check;
  const onward = inSession ? button("leave-check", "Go on") : read ? button("next-lesson", "Next lesson") : button("leave-check", "Home");
  if (missed)
    return `${title(check, "Test")}
      <p class="ask">${right}. You need all of them.</p>
      <div class="row">${button("again", "Try again")}${textButton("leave-check", "Later")}</div>`;
  const learned = statusOf(state, LESSONS, lesson) === "learned";
  return `${title(check, "Test")}
    <p class="ask">${right}. <span class="tag ok">${learned ? "Learned" : "Passed"}</span></p>
    ${learned ? "" : `<p class="hint">Pass it once more on another day and the lesson counts as learned.</p>`}
    <div class="row">${onward}${!inSession && read ? textButton("leave-check", "Home") : ""}</div>`;
}

export function quiz(state, check) {
  if (isOver(check)) return `<section class="quiz">${result(state, check)}</section>`;
  const { questions, at, shown, picked } = check;
  const q = questions[at];
  const isKana = kanaOf(LESSONS[check.lesson]);
  const last = at + 1 === questions.length;
  return `
    <section class="quiz">
      ${title(check, `Test · ${at + 1} of ${questions.length}`)}
      ${
        q.options
          ? `<p class="${isKana ? "big-kana jp" : "ask"}">${isKana ? q.ask : `Which one means this?<br>${esc(q.ask)}`}</p>
             ${optionList("choose", q, shown ? picked : null)}
             <div class="row">${shown ? button("next-question", last ? "See how it went" : "Next") : textButton("leave-check", "Later")}${isKana && state.current?.check !== check ? knowsKana(isKana) : ""}</div>`
          : `<p class="ask">${esc(q.ask)}</p>
             ${
               shown
                 ? `<p class="answer jp">${q.answer}</p>
                    <div class="row">${button("got-it", "Got it")}${button("not-yet", "Not yet", "ghost")}</div>`
                 : `<p class="hint">Say it in Japanese. Close counts.</p>
                    <div class="row">${button("reveal", "Show answer")}${textButton("leave-check", "Later")}</div>`
             }`
      }
    </section>`;
}
