import { LESSONS } from "../../../data/guide/index.js";
import { CHAPTERS } from "../../domain/progress.js";
import { chapterName, episodeTag, plusCards } from "../components.js";
import { gloss } from "../gloss.js";
import { esc, num } from "../html.js";
import { homeView } from "./home.js";

export function doneView(store) {
  const { ui } = store;
  const l = ui.last;
  if (!l) return homeView(store);
  const up = l.to.level > l.from.level;
  const chapter = l.clearedChapter === null ? null : CHAPTERS[l.clearedChapter];
  const next = chapter && CHAPTERS[l.clearedChapter + 1];
  const big = up || chapter || l.milestones.length > 0;
  return `
    <section class="done-view ${big ? "big-day" : ""}">
      ${big ? `<div class="burst" aria-hidden="true"></div>` : ""}
      <div class="hanko" ${gloss("すみ", "done, finished")}>済</div>
      <p class="ep-line">${episodeTag(l.episode, l.firstToday ? "" : " · おまけ")}</p>
      <h1 class="jp" ${gloss("", "good work today (said after finishing something)")}>おつかれさま</h1>
      ${
        chapter
          ? `<p class="banner"><span class="jp" ${gloss("かん", "the end (of a story)")} data-word="完">${chapter.no} 完</span></p>
             <p class="muted">${next ? `Next: ${next.no} ${chapterName(next)}, ${next.name}` : "You reached the end of the road."}</p>`
          : up
            ? `<p class="banner"><span class="jp">レベルアップ！</span></p>`
            : ""
      }
      ${l.cards ? `<p class="learned">${num(l.cards)} Anki card${l.cards === 1 ? "" : "s"} ${l.extra ? plusCards(l.extra) : ""}</p>` : ""}
      ${l.milestones.map((name) => `<p class="learned"><span class="tag">Milestone</span> ${name}</p>`).join("")}
      ${l.learned.map((i) => `<p class="learned"><span class="tag ok">Learned</span> ${esc(LESSONS[i].title)}</p>`).join("")}
      <div class="lv lv-done">
        <span class="lv-n">Lv. <b>${l.to.level}</b></span>
        <div class="progress exp"><span style="--from:${up ? 0 : (l.from.into / l.from.need) * 100}%;width:${(l.to.into / l.to.need) * 100}%"></span></div>
        <span class="cap">+${l.exp} EXP</span>
      </div>
      <button class="btn primary" data-action="nav" data-to="home">Home</button>
      <button class="tsuzuku" data-action="nav" data-to="home" ${gloss("", "to be continued")}>つづく</button>
    </section>`;
}
