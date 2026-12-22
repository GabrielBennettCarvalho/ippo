// This month as a paper calendar on the wall, with a stamp on every day you studied.
import { dateParts } from "../domain/japanese/dates.js";
import { dateKey } from "../domain/session.js";
import { datePart } from "./components.js";
import { gloss } from "./gloss.js";

const TORN = `<svg class="torn" viewBox="0 0 600 10" aria-hidden="true" preserveAspectRatio="none"><path d="M0 0H600V3L588 7 571 3 549 6 530 2 506 8 480 4 455 8 431 3 402 6 377 2 350 8 322 4 300 6 271 2 246 8 221 3 190 6 166 2 139 8 112 4 88 8 61 3 37 6 14 2 0 6Z"/></svg>`;
const CIRCLE = `<svg class="circled" viewBox="0 0 50 42" aria-hidden="true"><path d="M33 5C20 1 5 8 5 21c0 12 13 18 25 16 11-2 17-10 15-19C43 8 31 3 19 6"/></svg>`;
const STAMP = `<b class="jp" ${gloss("すみ", "done, finished")}>済</b>`;

export function calendar({ state }) {
  const now = new Date();
  const day = (d) => new Date(now.getFullYear(), now.getMonth(), d);
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const lead = (day(1).getDay() + 6) % 7; // Monday first
  const { month } = dateParts(now);
  let studied = 0;
  let minutes = 0;
  const cells = Array(lead).fill("<span></span>");
  for (let d = 1; d <= days; d++) {
    const key = dateKey(day(d));
    const total = state.days[key]?.sessions.reduce((sum, s) => sum + s.length, 0) ?? 0;
    if (total) studied++;
    minutes += total;
    const size = !total ? "" : total >= 60 ? "l3" : total >= 30 ? "l2" : "l1";
    const today = d === now.getDate();
    const label = total ? `${key}, ${total} min` : key;
    const current = today ? 'aria-current="date"' : "";
    const content = size ? STAMP : d;
    const circle = today ? CIRCLE : "";
    cells.push(`<span class="${size}" title="${label}" ${current}>${content}${circle}</span>`);
  }
  while (cells.length % 7) cells.push("<span></span>");
  return `
    <section class="cal">
      ${TORN}
      <div class="sheet">
        <header>
          <span class="month-no">${now.getMonth() + 1}</span>
          <h2>${datePart({ ...month, text: month.kanji })}${month.meaning}</h2>
          <p>${studied} ${studied === 1 ? "day" : "days"}<br>${minutes} min</p>
        </header>
        <div class="dow">${Array.from({ length: 7 }, (_, i) => datePart(dateParts(day(i + 1 - lead + 7)).weekday)).join("")}</div>
        <div class="grid">${cells.join("")}</div>
      </div>
    </section>`;
}
