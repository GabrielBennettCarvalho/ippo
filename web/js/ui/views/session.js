import { episodeNow } from "../../domain/progress.js";
import { RECIPES, STEPS, activeStep, elapsed, isOver } from "../../domain/session.js";
import { episodeTag, plusCards } from "../components.js";
import { clock, esc, num } from "../html.js";
import { STEP_BODIES } from "../steps.js";
import { homeView } from "./home.js";

function timerRow(step) {
  const over = isOver(step, Date.now());
  return `
    <div class="timer ${over ? "over" : ""}">
      <span data-timer>${clock(elapsed(step, Date.now()))}</span><span class="of">/ ${step.minutes}:00</span>
      ${over ? `<span class="tag">時間</span>` : ""}
      <button class="link" data-action="pause">${step.runningSince ? "Pause" : "Resume"}</button>
    </div>`;
}

export function sessionView(store) {
  const { state } = store;
  const s = state.current;
  if (!s) return homeView(store);
  const r = RECIPES[s.length];
  const active = activeStep(s);
  return `
    <section class="hello">
      <p class="date">${episodeTag(episodeNow(state.days, s.date))}${r.name} · ${s.length} min</p>
      <h1>${active ? esc(STEPS[active.id].title) : ""} <span class="jp h1-jp">${active ? STEPS[active.id].jp : ""}</span></h1>
    </section>
    <ol class="steps-list">
      ${s.steps
        .map((step, i) => {
          const info = STEPS[step.id];
          const isActive = step === active;
          const amount = step.cards ? `${num(step.cards)} cards` : `${step.minutes} min`;
          const aside = isActive
            ? `<button class="link skip" data-action="skip">Skip</button>`
            : `${step.extra ? plusCards(step.extra) : ""}<span class="m">${amount}</span>`;
          return `
          <li class="step step-${step.id} ${step.status} ${isActive ? "active" : ""}">
            <div class="step-head">
              <span class="num">${step.status === "done" ? "✓" : step.status === "skipped" ? "–" : i + 1}</span>
              <span class="t">${esc(info.title)}</span>
              ${aside}
            </div>
            ${isActive ? `<div class="step-body">${timerRow(step)}${STEP_BODIES[step.id](store)}</div>` : ""}
          </li>`;
        })
        .join("")}
    </ol>
    <div class="session-foot">
      <button class="link" data-action="nav" data-to="home">Leave for now</button>
      <button class="link" data-action="quit">Stop session</button>
    </div>`;
}
