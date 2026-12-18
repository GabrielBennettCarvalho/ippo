import { LESSONS } from "../data/guide/index.js";
import { LENGTHS, RECIPES, STEPS, activeStep as stepOf, dateKey, elapsed, isOver, stepsOf } from "./core/session.js";
import { bookmark, lessonToUse } from "./core/reading.js";
import { CHAPTERS, chapterNow, cleared, episodes, learnedCount, levelFor, standing, statusOf, totalExp } from "./core/progress.js";
import { isSaved, romajiOf } from "./core/words.js";
import { dateParts } from "./core/japanese/dates.js";
import { createStore } from "./app/store.js";
import { createNavigation } from "./app/navigation.js";
import { createAnki } from "./app/anki.js";
import { createGrammar, readingAt } from "./app/grammar.js";
import { createSession } from "./app/session.js";
import { createWords } from "./app/words.js";
import { createSettings } from "./app/settings.js";
import * as storage from "./io/storage.js";
import * as data from "./io/data.js";
import * as cards from "./io/anki.js";
import { clock, esc, num } from "./ui/html.js";
import { gloss } from "./ui/gloss.js";
import { button, chapterName, datePart, episodeTag, goalRows, outsideLink, progressBar } from "./ui/components.js";
import { applyTheme, onSystemTheme, themeOf } from "./ui/theme.js";
import { installEvents } from "./ui/events.js";
import { hideLookup, installLookup } from "./ui/lookup.js";

const store = createStore(storage, () => new Date());
const { state, ui } = store;

/* ---------- helpers ---------- */

function todayJp() {
  const { month, day, weekday } = dateParts(new Date());
  return `${datePart(month)}${datePart(day)}（${datePart(weekday)}）`;
}
const stampedToday = () => Boolean(state.days[dateKey(new Date())]?.sessions.length);
const episodeNow = () => episodes(state.days) + (stampedToday() ? 0 : 1);
const activeStep = () => stepOf(state.current);
const target = () => state.settings.targets[state.current?.length ?? 30];

const ICONS = {
  sun: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
};

/* ---------- views ---------- */

function header() {
  const a = ui.anki.status;
  const label = { ok: "Anki connected", checking: "Looking for Anki", offline: "Anki not running", denied: "Anki blocked this page" }[a];
  const dark = themeOf(state.settings) === "dark";
  const link = (view, name) =>
    `<button class="link ${ui.view === view ? "on" : ""}" ${ui.view === view ? 'aria-current="page"' : ""} data-action="nav" data-to="${view}">${name}</button>`;
  return `
    <header class="top">
      <button class="brand" data-action="nav" data-to="home" aria-label="ippo, home">
        <span class="brand-mark">歩</span><span class="brand-word">ippo</span>
      </button>
      <nav>
        ${link("roadmap", "Roadmap")}${link("guide", "Grammar")}${link("words", "Words")}${link("settings", "Settings")}
        <span class="anki-dot ${a}" title="${label}" role="status" aria-label="${label}"><i></i>Anki</span>
        <button class="icon" data-action="theme" aria-label="${dark ? "Switch to light mode" : "Switch to dark mode"}" title="${dark ? "Light mode" : "Dark mode"}">${dark ? ICONS.sun : ICONS.moon}</button>
      </nav>
    </header>`;
}

function ankiStrip() {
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
function statusCard() {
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

function roadmapView() {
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

function calendar() {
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

function resumeCard() {
  const s = state.current;
  if (!s) return "";
  const step = activeStep();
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

function homeView() {
  const at = bookmark(state, LESSONS).lesson;
  const done = stampedToday();
  return `
    <section class="hello">
      <p class="date">${episodeTag(episodeNow())}<span class="jp">${todayJp()}</span></p>
      <h1>${state.current ? "Pick up where you left off?" : done ? "Done for today." : "How long today?"}</h1>
      ${done && !state.current ? `<p class="sub">Another session counts as <span class="jp" ${gloss("", "a bonus, an extra")}>おまけ</span>, a bonus.</p>` : ""}
      <span class="tate" aria-hidden="true">一歩ずつ</span>
    </section>

    <div class="home-grid">
    <div class="col-main">
    ${resumeCard()}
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

    ${ankiStrip()}

    ${
      state.settings.kanaMode
        ? `<p class="next-up"><span class="label">Kana mode</span><span>Drilling kana instead of grammar</span></p>`
        : `<button class="next-up" data-action="nav" data-to="guide">
            <span class="label">Grammar</span><span class="lesson-link">${esc(LESSONS[at].title)}</span>
            <span class="muted">${at + 1}/${LESSONS.length}</span></button>`
    }
    </div>
    <aside class="col-side">${statusCard()}${calendar()}</aside>
    </div>`;
}

function timerRow(step) {
  if (STEPS[step.id].untimed) return "";
  const over = isOver(step, Date.now());
  return `
    <div class="timer ${over ? "over" : ""}">
      <span data-timer>${clock(elapsed(step, Date.now()))}</span><span class="of">/ ${step.minutes}:00</span>
      ${over ? `<span class="tag">時間</span>` : ""}
      <button class="link" data-action="pause">${step.runningSince ? "Pause" : "Resume"}</button>
    </div>`;
}

function stepBody(step) {
  const s = state.settings;
  const a = ui.anki;
  switch (step.id) {
    case "anki": {
      const goal = target();
      if (a.status !== "ok") {
        return `<p>About <strong>${goal} reviews</strong>.</p>
          <div class="row">${button("done", "Done")}
          ${button("retry-anki", "Connect Anki", "ghost")}</div>`;
      }
      const reviewed = a.reviewed ?? 0;
      const pct = Math.min(100, Math.round((reviewed / goal) * 100));
      const reached = reviewed >= goal;
      return `
        ${progressBar(pct, reached ? "full" : "")}
        <p class="count"><strong>${reviewed}</strong> / ${goal}${a.due ? `<span class="muted"> · ${num(a.due.review + a.due.learn)} due</span>` : ""}
          ${reached ? `<span class="tag ok">Goal reached</span>` : ""}</p>
        <p class="hint">3-second rule: blank after 3 seconds → <em>Again</em>.</p>
        <div class="row">
          <button class="btn ${reached ? "ghost" : "primary"}" data-action="open-anki" ${s.deck ? "" : "disabled"}>Open in Anki</button>
          <button class="btn ${reached ? "primary" : "ghost"}" data-action="done">Next</button>
        </div>`;
    }
    case "grammar":
      if (state.current.check) return checkCard(state.current.check);
      if (state.grammarIndex < LESSONS.length) return reader();
      return `<p>You've read the whole guide. Reread a lesson that still feels shaky.</p>
        <div class="row">${button("done", "Done")}
        <button class="btn ghost" data-action="nav" data-to="guide">Pick a lesson</button></div>`;
    case "kana":
      return `
        <p class="hint">Hiragana and katakana until they're quick again.</p>
        <div class="row">
          ${outsideLink(s.kanaUrl, "Open kana drill ↗", "btn ghost")}
          ${button("done", "Done")}
        </div>`;
    case "speak": {
      const list = a.words;
      const lesson = lessonToUse(state, LESSONS);
      const ready = Array.isArray(list) && list.length > 0;
      let words = "";
      if (list === "loading") words = `<p class="muted">…</p>`;
      else if (ready)
        words = `<ul class="words">${list
          .map(
            (w) => `<li><span class="jp">${esc(w.word)}</span>${w.reading ? `<small class="jp">${esc(w.reading)}</small>` : ""}${romajiOf(w, state.settings) ? `<small class="romaji">${esc(romajiOf(w, state.settings))}</small>` : ""}<small>${esc(w.meaning)}</small></li>`,
          )
          .join("")}</ul>`;
      return `
        ${words}
        <p class="hint">${ready || list === "loading" ? "Say a new sentence with each word." : "Pick 3 words from today's cards and say a new sentence with each."}</p>
        ${lesson ? `<p class="hint">Try to use: <em>${esc(lesson.title)}</em></p>` : ""}
        <div class="row">
          ${button("done", "Done")}
          ${ready ? button("more-words", "Other words", "ghost") : list === "loading" ? "" : button("more-words", "Get words from Anki", "ghost")}
        </div>`;
    }
    case "immerse": {
      const { text, links } = CHAPTERS[chapterNow(state, LESSONS)].enjoy;
      return `
        <p class="enjoy">${esc(text)}</p>
        <div class="row">
          ${button("done", "Done")}
          ${links.map(([name, url]) => outsideLink(url, `${esc(name)} ↗`, "btn ghost")).join("")}
        </div>`;
    }
  }
  return "";
}

function checkCard({ lesson, questions, at, shown }) {
  const [ja, en] = questions[at];
  return `
    <section class="quiz">
      <p class="lesson"><span class="muted">Check · ${at + 1} of ${questions.length}</span><strong>${esc(LESSONS[lesson].title)}</strong></p>
      <p class="ask">${esc(en)}</p>
      ${
        shown
          ? `<p class="answer jp">${ja}</p>
             <div class="row">${button("got-it", "Got it")}${button("not-yet", "Not yet", "ghost")}</div>`
          : `<p class="hint">Say it in Japanese. Close counts.</p>
             <div class="row">${button("reveal", "Show answer")}</div>`
      }
    </section>`;
}

function reader() {
  const { lesson, part } = readingAt(store);
  const { chapter, title, parts } = LESSONS[lesson];
  const inSession = ui.view === "session";
  const data = ui.lessons[lesson];
  const head = `
    <p class="lesson"><span class="muted">${esc(chapter)} · ${lesson + 1}/${LESSONS.length}</span><strong>${esc(title)}</strong></p>
    <div class="pips" role="img" aria-label="Part ${part + 1} of ${parts}">${Array.from({ length: parts }, (_, i) => `<i class="${i <= part ? "on" : ""}"></i>`).join("")}</div>`;
  if (!data) return `<article class="reader">${head}<p class="muted">…</p></article>`;
  if (data === "failed")
    return `<article class="reader">${head}<p>The lesson didn't load. Is ippo still running?</p>
      <div class="row">${button("read-retry", "Try again", "ghost")}</div></article>`;
  const now = data.parts[Math.min(part, data.parts.length - 1)];
  const last = part + 1 >= parts;
  const rows = now.words.split("<li>").length - 1;
  return `
    <article class="reader">
      <div class="reader-head">
        ${head}
        ${state.lookedUp ? "" : `<p class="tip">Click a Japanese word to see what it means. On a button, right-click it.</p>`}
        ${now.title === title ? "" : `<h2>${esc(now.title)}</h2>`}
      </div>
      <aside class="reader-side">
        ${inSession ? "" : outline(data.parts, part)}
        ${now.words ? `<section class="part-words" style="--rows:${rows}"><h3>Vocabulary</h3>${now.words}</section>` : ""}
      </aside>
      <div class="reader-text">
      <div class="guide">${now.html}</div>
      <div class="row">
        <button class="btn primary" data-action="read-next">${last ? "Finish lesson" : "Next part"}</button>
        ${inSession ? button("read-stop", "Stop here for today", "ghost") : ""}
        ${part > 0 ? `<button class="link" data-action="read-back">Previous part</button>` : ""}
      </div>
      <p class="credit">From ${outsideLink("https://guidetojapanese.org/learn/grammar", "Tae Kim's Guide to Learning Japanese")},
        ${outsideLink("https://creativecommons.org/licenses/by-nc-sa/3.0/us/", "CC BY-NC-SA 3.0")}. Reformatted into short parts.</p>
      </div>
    </article>`;
}

/** The lesson's parts by name. Only shown where there's room beside the text. */
const outline = (parts, at) => `
  <nav class="outline" aria-label="Parts of this lesson">
    <h3>In this lesson</h3>
    <ol>${parts
      .map((p, i) => `<li><button class="pick" ${i === at ? 'aria-current="true"' : ""} data-action="open-part" data-i="${i}">${esc(p.title)}</button></li>`)
      .join("")}</ol>
  </nav>`;

const MARKS = { learned: ["済", "learned"], read: ["✓", "read"], new: ["", ""] };

function lessonList() {
  const at = readingAt(store).lesson;
  const open = ui.section ?? LESSONS[at].chapter;
  const sections = [...new Set(LESSONS.map((l) => l.chapter))];
  const item = (l, i) => {
    const status = statusOf(state, LESSONS, i);
    const [mark, name] = MARKS[status];
    return `<li><button class="pick ${status}" ${i === at ? 'aria-current="true"' : ""} data-action="open-lesson" data-i="${i}">
      <span class="mark" ${name ? `title="${name}" role="img" aria-label="${name}"` : ""}>${mark}</span><span>${esc(l.title)}</span></button></li>`;
  };
  return `
    <details class="lessons" ${ui.lessonsOpen ? "open" : ""}>
      <summary>Lessons <span class="muted">${learnedCount(state, LESSONS)} learned of ${LESSONS.length}</span></summary>
      <div>${sections
        .map((name) => {
          const own = LESSONS.flatMap((l, i) => (l.chapter === name ? [i] : []));
          const done = own.filter((i) => statusOf(state, LESSONS, i) === "learned").length;
          return `
            <details name="section" data-section="${esc(name)}" ${name === open ? "open" : ""}>
              <summary>${esc(name)} <span class="muted">${done}/${own.length}</span></summary>
              <ul>${own.map((i) => item(LESSONS[i], i)).join("")}</ul>
            </details>`;
        })
        .join("")}</div>
    </details>`;
}

const guideView = () => `<div class="guide-grid">${lessonList()}${reader()}</div>`;

function wordRow(w, button) {
  return `<li><div><b class="jp">${esc(w.word)}</b>${w.reading ? `<span class="jp">${esc(w.reading)}</span>` : ""}${romajiOf(w, state.settings) ? `<span class="romaji">${esc(romajiOf(w, state.settings))}</span>` : ""}<p>${esc(w.meanings.join(" / "))}</p></div>${button}</li>`;
}

function resultsList() {
  if (!ui.query.trim()) return "";
  if (!ui.results.length) return `<p class="muted">Nothing found for “${esc(ui.query)}”.</p>`;
  return `<ul class="word-list">${ui.results
    .map((w, i) => wordRow(w, `<button class="btn ghost sm" data-action="keep" data-i="${i}">${isSaved(state.saved, w) ? "Remove" : "Save"}</button>`))
    .join("")}</ul>`;
}

function wordsView() {
  return `
    <section class="hello"><h1>Words <span class="jp h1-jp" ${gloss("たんごちょう", "vocabulary notebook")}>単語帳</span></h1></section>
    <input id="search" class="input" type="text" autocomplete="off" aria-label="Search the dictionary" placeholder="Search in Japanese or English" value="${esc(ui.query)}">
    <div id="results">${resultsList()}</div>
    <h2 class="saved-head">Saved <span class="muted">${state.saved.length}</span></h2>
    ${
      state.saved.length
        ? `<ul class="word-list">${state.saved
            .map((w) => wordRow(w, `<button class="link" data-action="forget" data-word="${esc(w.word)}" data-reading="${esc(w.reading)}" aria-label="Remove ${esc(w.word)}">Remove</button>`))
            .join("")}</ul>`
        : `<p class="muted">Click any Japanese word in ippo and save it. It shows up here.</p>`
    }
    <p class="credit">Dictionary: ${outsideLink("https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project", "JMdict")} by the EDRDG,
      ${outsideLink("https://creativecommons.org/licenses/by-sa/4.0/", "CC BY-SA 4.0")}.</p>`;
}

function sessionView() {
  const s = state.current;
  if (!s) return homeView();
  const r = RECIPES[s.length];
  const active = activeStep();
  return `
    <section class="hello">
      <p class="date">${episodeTag(episodeNow())}${r.name} · ${s.length} min</p>
      <h1>${active ? esc(STEPS[active.id].title) : ""} <span class="jp h1-jp">${active ? STEPS[active.id].jp : ""}</span></h1>
    </section>
    <ol class="steps-list">
      ${s.steps
        .map((step, i) => {
          const info = STEPS[step.id];
          const isActive = step === active;
          return `
          <li class="step step-${step.id} ${step.status} ${isActive ? "active" : ""}">
            <div class="step-head">
              <span class="num">${step.status === "done" ? "✓" : step.status === "skipped" ? "–" : i + 1}</span>
              <span class="t">${esc(info.title)}</span>
              ${isActive ? `<button class="link skip" data-action="skip">Skip</button>` : `<span class="m">${info.untimed ? "no timer" : `${step.minutes} min`}</span>`}
            </div>
            ${isActive ? `<div class="step-body">${timerRow(step)}${stepBody(step)}</div>` : ""}
          </li>`;
        })
        .join("")}
    </ol>
    <div class="session-foot">
      <button class="link" data-action="nav" data-to="home">Leave for now</button>
      <button class="link" data-action="quit">Stop session</button>
    </div>`;
}

function doneView() {
  const l = ui.last;
  if (!l) return homeView();
  const up = l.to.level > l.from.level;
  const chapter = l.clearedChapter === null ? null : CHAPTERS[l.clearedChapter];
  const next = chapter && CHAPTERS[l.clearedChapter + 1];
  const big = up || chapter;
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
      ${l.learned.map((i) => `<p class="learned"><span class="tag ok">Learned</span> ${esc(LESSONS[i].title)}</p>`).join("")}
      <div class="lv lv-done">
        <span class="lv-n">Lv. <b>${l.to.level}</b></span>
        <div class="progress exp"><span style="--from:${up ? 0 : (l.from.into / l.from.need) * 100}%;width:${(l.to.into / l.to.need) * 100}%"></span></div>
        <span class="cap">+${l.exp} EXP</span>
      </div>
      <button class="btn primary" data-action="nav" data-to="home">Home</button>
      <span class="tsuzuku" ${gloss("", "to be continued")}>つづく</span>
    </section>`;
}

function settingsView() {
  const s = state.settings;
  const a = ui.anki;
  const deckField =
    a.status === "ok" && a.decks.length
      ? `<select name="deck"><option value="">Choose a deck…</option>${a.decks
          .map((d) => `<option ${d === s.deck ? "selected" : ""}>${esc(d)}</option>`)
          .join("")}</select>`
      : `<span class="muted">Open Anki first. <button class="link" data-action="retry-anki">Retry</button></span>`;
  return `
    <section class="hello"><h1>Settings</h1></section>
    <section class="settings">
      <div class="group">
        <h2>Anki</h2>
        <label class="field"><span>Deck</span>${deckField}</label>
        <div class="targets">
          <span class="field-label">Reviews per session</span>
          ${LENGTHS
            .map((len) => `<label class="field small"><span>${len} min</span><input type="number" min="1" max="999" name="target-${len}" value="${s.targets[len]}"></label>`)
            .join("")}
        </div>
      </div>
      <div class="group">
        <h2>Grammar</h2>
        <label class="field"><span>Current Tae Kim lesson</span>
          <select name="grammarIndex">${LESSONS.map(
            (l, i) => `<option value="${i}" ${i === state.grammarIndex ? "selected" : ""}>${i + 1}. ${esc(l.title)}</option>`,
          ).join("")}</select></label>
      </div>
      <div class="group">
        <h2>Kana</h2>
        <label class="check"><input type="checkbox" name="kanaMode" ${s.kanaMode ? "checked" : ""}> Drill kana instead of grammar</label>
        <label class="check"><input type="checkbox" name="romaji" ${s.romaji ? "checked" : ""}> Show romaji under readings</label>
        <label class="field"><span>Kana drill link</span><input type="url" name="kanaUrl" value="${esc(s.kanaUrl)}"></label>
      </div>
      <div class="group">
        <h2>Look</h2>
        <label class="field"><span>Theme</span>
          <select name="theme">${["system", "light", "dark"]
            .map((t) => `<option value="${t}" ${s.theme === t ? "selected" : ""}>${t[0].toUpperCase() + t.slice(1)}</option>`)
            .join("")}</select></label>
      </div>
    </section>`;
}

/* ---------- render loop ---------- */

const root = document.getElementById("app");
const VIEWS = { home: homeView, session: sessionView, done: doneView, settings: settingsView, roadmap: roadmapView, guide: guideView, words: wordsView };
let drawn = null; // the view on screen

/** Back up to what's new. Never down: that reads as the page jumping. */
function scrollBack(target) {
  const el = target === "top" || ui.view === "guide" ? null : document.querySelector(`.${target}`);
  const top = el ? Math.max(0, scrollY + el.getBoundingClientRect().top - 24) : 0;
  window.scrollTo({ top: Math.min(scrollY, top) });
}

function draw() {
  applyTheme(state.settings);
  if (ui.view !== drawn) hideLookup();
  drawn = ui.view;

  const active = document.activeElement;
  const focused = active?.id ? `#${active.id}` : active?.name ? `[name="${active.name}"]` : "";
  const caret = focused && active.type === "text" ? active.selectionStart : null;
  const listAt = document.querySelector(".lessons > div")?.scrollTop;

  root.innerHTML = header() + `<main class="view view-${ui.view}">${VIEWS[ui.view]()}</main>`;

  const list = document.querySelector(".lessons > div");
  if (list) {
    // Keep the lesson list where it was; on arrival, show the lesson you're on.
    const current = list.querySelector("[aria-current]");
    list.scrollTop = listAt ?? current.getBoundingClientRect().top - list.getBoundingClientRect().top - list.clientHeight / 2;
  }
  const again = focused && document.querySelector(focused);
  if (again) {
    again.focus();
    if (caret !== null) again.setSelectionRange(caret, caret);
  }
  if (ui.scroll) scrollBack(ui.scroll);
  ui.scroll = null;
}

/** The ticking clock, without redrawing the whole page. */
function drawClock() {
  const step = activeStep();
  const el = document.querySelector("[data-timer]");
  if (!step || !el) return;
  el.textContent = clock(elapsed(step, Date.now()));
  if (isOver(step, Date.now()) && !el.closest(".timer").classList.contains("over")) draw();
}

const drawResults = () => (document.getElementById("results").innerHTML = resultsList());

/* ---------- putting it together ---------- */

const anki = createAnki(store, cards);
const words = createWords(store, data.loadDictionary);
const settings = createSettings(store);
const grammar = createGrammar(store, { loadLesson: data.loadLesson, finishStep: (status) => session.finishStep(status) });
const session = createSession(store, { anki, grammar, go: (view) => navigation.go(view) });
const navigation = createNavigation(store, { session, guide: { enter: grammar.openGuide }, words: { enter: words.open } });

installEvents({ store, session, grammar, anki, words, settings, navigation, renderer: { drawResults } });
installLookup({ state, words });
store.subscribe(draw);
store.subscribe(grammar.preload);
storage.onChange(store.reload);
onSystemTheme(draw);

draw();
grammar.preload();
session.open();

setInterval(() => {
  session.tick();
  drawClock();
}, 1000);
setInterval(session.poll, 5000);
