import { LESSONS } from "../../../data/guide/index.js";
import { dateParts } from "../../core/japanese/dates.js";
import { CHAPTERS, chapterNow, episodeNow, isStamped, levelFor, standing, totalExp } from "../../core/progress.js";
import { bookmark } from "../../core/reading.js";
import { LENGTHS, RECIPES, STEPS, activeStep, dateKey, stepsOf } from "../../core/session.js";
import { button, chapterName, datePart, episodeTag, goalRows, progressBar } from "../components.js";
import { gloss } from "../gloss.js";
import { esc, num } from "../html.js";

function todayJp() {
  const { month, day, weekday } = dateParts(new Date());
  return `${datePart(month)}${datePart(day)}（${datePart(weekday)}）`;
}

function ankiStrip({ state, ui }) {
  const a = ui.anki;
  if (a.status === "checking") return `<section class="strip"><p class="muted">Looking for Anki…</p></section>`;
  if (a.status !== "ok") {
    return `
      <section class="strip warn">
        <p><strong>${a.status === "denied" ? "Anki blocked this page" : "Anki isn't running"}</strong><span class="muted"> · you can still tick reviews off by hand</span></p>
        <button class="btn ghost sm" data-action="retry-anki">Retry</button>
      </section>`;
  }
  if (!state.settings.deck) {
    return `<section class="strip"><p><strong>Which deck?</strong></p>
      <button class="btn ghost sm" data-action="nav" data-to="settings">Choose deck</button></section>`;
  }
  const due = a.due ? a.due.review + a.due.learn : null;
  const t = state.settings.targets;
  return `
    <section class="strip">
      <div class="figures">
        <div><span class="fig">${due === null ? "–" : num(due)}</span><span class="cap">due</span></div>
        <div><span class="fig">${a.reviewed ?? "–"}</span><span class="cap">reviewed today</span></div>
        <div><span class="fig">${t[10]}–${t[60]}</span><span class="cap">today's part</span></div>
      </div>
      <span class="deck" title="Deck">${esc(state.settings.deck)}</span>
    </section>`;
}

/** Level and current chapter, like a status window in an RPG. */
function statusCard({ state }) {
  const lv = levelFor(totalExp(state.days));
  const c = CHAPTERS[chapterNow(state, LESSONS)];
  return `
    <section class="status">
      <div class="lv">
        <span class="lv-n">Lv. <b>${lv.level}</b></span>
        ${progressBar((lv.into / lv.need) * 100, "exp")}
        <span class="cap">${lv.into} / ${lv.need} EXP</span>
      </div>
      <p class="chapter-name"><span class="no">${c.no}</span> ${chapterName(c)} <span class="muted">${c.name}</span></p>
      ${goalRows(chapterNow(state, LESSONS), standing(state, LESSONS))}
      <button class="link" data-action="nav" data-to="roadmap">See the whole road</button>
    </section>`;
}

function calendar({ state }) {
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1);
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const lead = (first.getDay() + 6) % 7; // Monday first
  let practiced = 0;
  let minutes = 0;
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(`<span class="cell blank"></span>`);
  for (let d = 1; d <= daysInMonth; d++) {
    const key = dateKey(new Date(now.getFullYear(), now.getMonth(), d));
    const total = state.days[key]?.sessions.reduce((s, x) => s + x.length, 0) ?? 0;
    if (total) {
      practiced++;
      minutes += total;
    }
    const level = !total ? "" : total >= 60 ? "l3" : total >= 30 ? "l2" : "l1";
    cells.push(
      `<span class="cell ${level} ${d === now.getDate() ? "today" : ""}" title="${key}${total ? ` · ${total} min` : ""}">${level ? `<b>済</b>` : d}</span>`,
    );
  }
  return `
    <section class="cal">
      <div class="cal-head">
        <h2>${now.toLocaleString("en-US", { month: "long" })} <span class="jp">${datePart(dateParts(now).month)}</span></h2>
        <p>${practiced} ${practiced === 1 ? "day" : "days"} · ${minutes} min</p>
      </div>
      <div class="dow">${["Mo", "Tu", "We", "Th", "Fr", "Sa", "Su"].map((d) => `<span>${d}</span>`).join("")}</div>
      <div class="grid">${cells.join("")}</div>
    </section>`;
}

function resumeCard({ state }) {
  const s = state.current;
  if (!s) return "";
  const step = activeStep(s);
  const index = s.steps.indexOf(step);
  return `
    <section class="resume">
      <div>
        <span class="label">Unfinished</span>
        <p><strong>${RECIPES[s.length].name}</strong> · ${esc(STEPS[step.id].title)} <span class="muted">(${index + 1}/${s.steps.length})</span></p>
      </div>
      <div class="row tight">
        <button class="link" data-action="discard">Discard</button>
        ${button("resume", "Resume")}
      </div>
    </section>`;
}

export function homeView(store) {
  const { state } = store;
  const today = dateKey(new Date());
  const at = bookmark(state, LESSONS).lesson;
  const done = isStamped(state.days, today);
  return `
    <section class="hello">
      <p class="date">${episodeTag(episodeNow(state.days, today))}<span class="jp">${todayJp()}</span></p>
      <h1>${state.current ? "Pick up where you left off?" : done ? "Done for today." : "How long today?"}</h1>
      ${done && !state.current ? `<p class="sub">Another session counts as <span class="jp" ${gloss("", "a bonus, an extra")}>おまけ</span>, a bonus.</p>` : ""}
      <span class="tate" aria-hidden="true">一歩ずつ</span>
    </section>

    <div class="home-grid">
    <div class="col-main">
    ${resumeCard(store)}
    <section class="choices ${done ? "after" : ""}">
      ${LENGTHS
        .map((len) => {
          const r = RECIPES[len];
          return `
          <button class="choice" data-action="start" data-length="${len}">
            <span class="mins">${len}<small>min</small></span>
            <span class="name">${r.name} <span class="jp">${r.jp}</span></span>
            <span class="steps">${stepsOf(len, state.settings.kanaMode)
              .map(([id]) => `<i>${esc(STEPS[id].title)}</i>`)
              .join("")}</span>
          </button>`;
        })
        .join("")}
    </section>

    ${ankiStrip(store)}

    ${
      state.settings.kanaMode
        ? `<p class="next-up"><span class="label">Kana mode</span><span>Drilling kana instead of grammar</span></p>`
        : `<button class="next-up" data-action="nav" data-to="guide">
            <span class="label">Grammar</span><span class="lesson-link">${esc(LESSONS[at].title)}</span>
            <span class="muted">${at + 1}/${LESSONS.length}</span></button>`
    }
    </div>
    <aside class="col-side">${statusCard(store)}${calendar(store)}</aside>
    </div>`;
}
