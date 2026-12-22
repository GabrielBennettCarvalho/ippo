// Pieces of markup that several screens share.
import { esc, num } from "./html.js";
import { gloss } from "./gloss.js";
import { goalsOf } from "../domain/progress.js";

export const button = (action, label, look = "primary") => `<button class="btn ${look}" data-action="${action}">${label}</button>`;

export const textButton = (action, label) => `<button class="link" data-action="${action}">${label}</button>`;

/** script: "hiragana" or "katakana" */
export const knowsKana = (script) => `<button class="link" data-action="know-kana" data-script="${script}">I already know ${script}</button>`;

/** Anki cards past the goal. */
export const plusCards = (extra) => `<span class="plus">+${num(extra)}</span>`;

export const progressBar = (percent, look = "") => `<div class="progress ${look}"><span style="width:${percent}%"></span></div>`;

export const outsideLink = (url, text, look = "") =>
  `<a ${look ? `class="${look}" ` : ""}href="${esc(url)}" target="_blank" rel="noopener">${text}</a>`;

export const datePart = (p) => `<span ${gloss(p.reading, p.meaning, p.word)}>${p.text}</span>`;

/** Every day you studied is an episode. */
export const episodeTag = (n, extra = "") => `<span class="ep" ${gloss(`だい${n}わ`, `episode ${n}`, `第${n}話`)}>第${n}話${extra}</span>`;

export const chapterName = (c) => `<span class="jp" ${gloss(c.reading, c.name)}>${c.jp}</span>`;

/** A chapter on the road: its number, or a stamp once it's behind you. where: "past", "now" or "ahead". */
export const stone = (i, where) => `<span class="stone">${where === "past" ? "済" : "一二三四五"[i]}</span>`;

export const goalRows = (chapter, have) =>
  `<ul class="goals">${goalsOf(chapter, have)
    .map(
      (g) => `<li class="${g.done ? "met" : ""}">
        <span>${g.name}</span><span class="n">${g.done ? "✓ " : ""}${num(g.now)} / ${num(g.need)}</span>
        ${progressBar((g.now / g.need) * 100, g.done ? "full" : "")}</li>`,
    )
    .join("")}</ul>`;
