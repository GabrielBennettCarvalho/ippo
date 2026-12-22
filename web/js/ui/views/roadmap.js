import { LESSONS } from "../../../data/guide/index.js";
import { milestonesOf, paceOf, standingStill, timeLeft } from "../../domain/milestones.js";
import { CHAPTERS, cleared, goalsOf, placeOnRoad, standing } from "../../domain/progress.js";
import { dateKey } from "../../domain/session.js";
import { chapterName, goalRows, stone } from "../components.js";
import { gloss } from "../gloss.js";
import { aboutDays, num } from "../html.js";
import { speakingIn } from "../speaking.js";

function stop({ done, name, now, need, kind }) {
  const progress = done ? "✓" : `${num(now)} / ${num(need)}${kind === "lessons" ? " lessons" : ""}`;
  return `<li class="${done ? "met" : ""}"><span>${name}</span><span class="n">${progress}</span></li>`;
}

const stops = (chapter, state) => `
  <ul class="stops">${milestonesOf(chapter, state, LESSONS)
    .map(stop)
    .join("")}</ul>`;

const STILL = { words: "no new words you know well", lessons: "no lesson learned", days: "no day studied" };

/** Only for this chapter and the next: further off it would be a guess. */
function when(goals, pace, isNow) {
  const left = timeLeft(goals, pace);
  if (left !== null) return `<p>Done in ${aboutDays(left)}, at your pace</p>`;
  return isNow ? `<p>No estimate yet: ${standingStill(goals, pace).map((kind) => STILL[kind]).join(" and ")} in the last 4 weeks</p>` : "";
}

export function roadmapView({ state }) {
  const have = standing(state, LESSONS);
  const pace = paceOf(state, dateKey(new Date()));
  const knowsPace = "days" in pace && "words" in pace;
  const done = cleared(state, LESSONS);
  return `
    <section class="hello"><h1>Roadmap <span class="jp h1-jp" ${gloss("みちのり", "the road, the journey")}>道のり</span></h1>
      ${knowsPace ? "" : `<p class="muted">After a week of use, you'll see here about when you reach each chapter.</p>`}</section>
    <ol class="road">
      ${CHAPTERS.map((c, i) => {
        const where = placeOnRoad(i, done);
        return `
        <li class="${where}">
          ${stone(i, where)}
          <div>
            <h2>${chapterName(c)} <small>${c.name}</small></h2>
            <p>${c.aim}<br>Speaking: ${speakingIn(c)}</p>
            ${
              where === "past"
                ? ""
                : `${knowsPace && i <= done + 1 ? when(goalsOf(i, have), pace, where === "now") : ""}
                   ${goalRows(i, have)}
                   <h3>Milestones on the way</h3>${stops(i, state)}`
            }
          </div>
        </li>`;
      }).join("")}
    </ol>`;
}
