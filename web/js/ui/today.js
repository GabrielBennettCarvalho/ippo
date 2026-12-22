// Today's plan on the home page: what each kind of thing on it is called and what its button does.
import { LESSONS } from "../../data/guide/index.js";
import { hasTest } from "../domain/progress.js";
import { elapsed } from "../domain/session.js";
import { bookmark } from "../domain/reading.js";
import { outsideLink, textButton } from "./components.js";
import { gloss } from "./gloss.js";
import { clock, esc, num } from "./html.js";
import { speakingTitle } from "./speaking.js";

/** Why Anki can't be asked, with the way out, or "" when it can. */
function ankiTrouble({ state, ui }) {
  const link = (action, label, to = "") => ` <button class="link" data-action="${action}" ${to && `data-to="${to}"`}>${label}</button>`;
  const { status } = ui.anki;
  if (status === "checking") return "Looking for Anki…";
  if (status !== "ok") return (status === "denied" ? "Anki blocked this page" : "Anki isn't running") + link("retry-anki", "Retry");
  return state.settings.deck ? "" : `No deck chosen${link("nav", "Choose", "settings")}`;
}

// action: what its button does, as [label, data-action, its value].
const ITEMS = {
  anki: {
    title({ ui }, { goal, extra, done }) {
      if (!extra || done) return `Review ${goal} Anki card${goal === 1 ? "" : "s"}`;
      const left = goal - (ui.anki.reviewed ?? 0);
      return `Review ${Math.min(10, Math.max(1, left))} more Anki cards`;
    },
    note(store, { goal }) {
      const { reviewed, due } = store.ui.anki;
      return ankiTrouble(store) || [reviewed && `${Math.max(0, goal - reviewed)} to go`, due && `${num(due.review + due.learn)} due`].filter(Boolean).join(", ");
    },
    action: (store) => (ankiTrouble(store) ? null : ["Open Anki", "open-anki"]),
    byHand: ankiTrouble,
  },
  read: {
    title({ state }, { done, lesson, part }) {
      const at = done ? { lesson, part } : bookmark(state, LESSONS);
      return `Read ${esc(LESSONS[at.lesson].title)}, part ${at.part + 1} of ${LESSONS[at.lesson].parts}`;
    },
    note({ state }) {
      const { lesson, part } = bookmark(state, LESSONS);
      return part + 1 === LESSONS[lesson].parts && hasTest(LESSONS[lesson]) ? "Then a short test" : "";
    },
    action: () => ["Read", "nav", "guide"],
  },
  check: {
    title: (_, { lesson }) => `Take the test on ${esc(LESSONS[lesson].title)}`,
    action: (_, { lesson }) => ["Start", "ask", lesson],
  },
  kana: {
    title: () => "Kana drill",
    note: ({ state }) => outsideLink(state.settings.kanaUrl, "Open drill ↗"),
    byHand: () => true,
  },
  speak: {
    title: ({ state }) => `Speak: ${speakingTitle(state).toLowerCase()}`,
    note: () => "3 sentences",
    action: () => ["Start", "speak"],
  },
};

const attributes = ([, action, value = ""]) => `data-action="${action}" data-to="${value}" data-i="${value}"`;

/** The time spent today. drawClock() in render.js keeps it going. */
export const runClock = (run) =>
  `<span data-run class="${run.runningSince ? "" : "paused"}" role="timer">${clock(elapsed(run, Date.now()))}</span>`;

/** "Just do": opens the next thing that can be done right now. */
export function justDo(store, run) {
  const next = run.items.find((i) => !i.done && ITEMS[i.id].action?.(store, i));
  const action = next ? ITEMS[next.id].action(store, next) : ["", "speak"];
  return `<button class="just-do" ${attributes(action)}>Just do <span class="jp" ${gloss("", "just doing it, nothing more to it")}>やるだけ</span>
    <small>${next ? ITEMS[next.id].title(store, next) : "Speak"}</small></button>`;
}

export function plan(store, run, stamped) {
  const list = run.items.filter((i) => !i.extra || i.done);
  const extras = run.items.filter((i) => i.extra && !i.done);
  const minutes = Math.round(elapsed(run, Date.now()) / 60);
  const row = (item) => {
    const { title, note, action, byHand } = ITEMS[item.id];
    const todo = !item.done && action?.(store, item);
    const i = run.items.indexOf(item);
    return `
      <li class="${item.done ? "done" : ""}">
        <span class="tick jp" ${item.done ? gloss("すみ", "done, finished") : 'aria-hidden="true"'}>${item.done ? "済" : ""}</span>
        <div class="what"><p>${title(store, item)}</p>${item.done ? "" : `<small>${note?.(store, item) ?? ""}</small>`}</div>
        ${!item.done && item.extra ? textButton("swap", "Something else") : ""}
        ${!item.done && byHand?.(store) ? `<button class="btn ghost sm" data-action="tick" data-i="${i}">Done</button>` : ""}
        ${todo ? `<button class="btn ghost sm" ${attributes(todo)}>${todo[0]}</button>` : ""}
      </li>`;
  };
  return `
    <section class="plan">
      <header><h2>${stamped ? "Done for today" : "Today's plan"}</h2>${minutes ? `<span class="muted">${minutes} min</span>` : ""}</header>
      ${list.length ? `<ol>${list.map(row).join("")}</ol>` : ""}
      ${extras.length ? `<h3>Extra, if you want</h3><ol>${extras.map(row).join("")}</ol>` : ""}
    </section>`;
}
