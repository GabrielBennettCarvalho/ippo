import { LESSONS } from "../../../data/guide/index.js";
import { todaysRun } from "../../app/today.js";
import { dateParts } from "../../domain/japanese/dates.js";
import { nextMilestone } from "../../domain/milestones.js";
import { CHAPTERS, chapterNow, cleared, episodeNow, goalsOf, isStamped, levelFor, placeOnRoad, standing, totalExp } from "../../domain/progress.js";
import { LENGTHS, RECIPES, STEPS, activeStep, dateKey, stepsOf } from "../../domain/session.js";
import { calendar } from "../calendar.js";
import { button, chapterName, datePart, stone } from "../components.js";
import { gloss } from "../gloss.js";
import { aboutDays, esc, num } from "../html.js";
import { openTests } from "../tests.js";
import { justDo, plan } from "../today.js";

/** 第10話 12月18日（金）, like an episode's title card. */
function title({ state }, date) {
  const { month, day, weekday } = dateParts(new Date());
  const n = episodeNow(state.days, date);
  return `<h1 class="episode"><span ${gloss(`だい${n}わ`, `episode ${n}`, `第${n}話`)}>第${n}話</span>
    <small class="jp">${datePart(month)}${datePart(day)}（${datePart(weekday)}）</small></h1>`;
}

function resumeCard({ state }) {
  const s = state.current;
  if (!s) return "";
  const step = activeStep(s);
  return `
    <section class="resume">
      <p><strong>${s.length} min</strong> unfinished: ${esc(STEPS[step.id].title)} <span class="muted">(${s.steps.indexOf(step) + 1}/${s.steps.length})</span></p>
      <div class="row tight">
        <button class="link" data-action="discard">Discard</button>
        ${button("resume", "Resume", "ghost")}
      </div>
    </section>`;
}

const lengths = ({ state }) => `
  <div class="lengths"><span class="muted">Or a set time</span>
    ${LENGTHS.map((n) => {
      const steps = stepsOf(n, state.settings.kanaMode).map(([id]) => STEPS[id].title);
      return `<button class="btn ghost" data-action="start" data-length="${n}" title="${RECIPES[n].name}: ${steps.join(", ")}">${n} min</button>`;
    }).join("")}
  </div>`;

const UNITS = { words: "word", lessons: "lesson", days: "day" };

function milestone({ state }, date) {
  const next = nextMilestone(state, LESSONS, date);
  if (!next) return "";
  const toGo = next.goals.map(({ kind, now, need }) => `${num(need - now)} ${UNITS[kind]}${need - now === 1 ? "" : "s"}`).join(", ");
  const pace = next.left === null ? "" : `, ${aboutDays(next.left)} at your pace`;
  return `<p class="next-stop">Next milestone: <b>${next.name}</b>. <span class="muted">${toGo} to go${pace}.</span></p>`;
}

/** The road in one line: where you are, what comes next and what this chapter still takes. */
function smallRoad(store, date) {
  const { state } = store;
  const lv = levelFor(totalExp(state.days));
  const done = cleared(state, LESSONS);
  const now = chapterNow(state, LESSONS);
  const goals = goalsOf(now, standing(state, LESSONS)).map((g) => `${num(g.now)} of ${num(g.need)} ${g.name}`);
  return `
    <section class="small-road">
      <header><h2>Lv. ${lv.level}</h2><span class="muted">${lv.into} of ${lv.need} EXP</span>
        <button class="link" data-action="nav" data-to="roadmap">Whole roadmap</button></header>
      ${milestone(store, date)}
      <ol>${CHAPTERS.map((c, i) => {
        const where = placeOnRoad(i, done);
        return `<li class="${where}">${stone(i, where)}<p>${chapterName(c)} ${c.name}</p>${where === "now" ? `<small>${goals.join("<br>")}</small>` : ""}</li>`;
      }).join("")}</ol>
    </section>`;
}

export function homeView(store) {
  const { state } = store;
  const date = dateKey(new Date());
  const run = todaysRun(store, date);
  return `
    <div class="home">
      <section class="do">
        ${title(store, date)}
        ${resumeCard(store)}
        ${justDo(store, run)}
        ${lengths(store)}
        ${plan(store, run, isStamped(state.days, date))}
      </section>
      <span class="tate" aria-hidden="true">一歩ずつ</span>
      <aside class="side">${calendar(store)}${openTests(store, date)}</aside>
      ${smallRoad(store, date)}
    </div>`;
}
