import { LESSONS } from "../../../data/guide/index.js";
import { CHAPTERS, cleared, standing } from "../../core/progress.js";
import { chapterName, goalRows } from "../components.js";
import { gloss } from "../gloss.js";

export function roadmapView({ state }) {
  const done = cleared(state, LESSONS);
  return `
    <section class="hello"><h1>Roadmap <span class="jp h1-jp" ${gloss("みちのり", "the road, the journey")}>道のり</span></h1></section>
    <ol class="road">
      ${CHAPTERS.map((c, i) => {
        const where = i < done ? "past" : i === done ? "now" : "ahead";
        return `
        <li class="${where}">
          <span class="stone">${where === "past" ? "済" : "一二三四五"[i]}</span>
          <div>
            <h2>${chapterName(c)} <small>${c.name}</small></h2>
            ${where === "past" ? "" : goalRows(i, standing(state, LESSONS))}
          </div>
        </li>`;
      }).join("")}
    </ol>`;
}
