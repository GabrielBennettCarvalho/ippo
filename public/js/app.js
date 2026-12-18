import { RECIPES, STEPS } from "./content.js";
import { LESSONS } from "../data/guide/index.js";
import { CHAPTERS, QUESTIONS, chaptersCleared, goalsOf, lessonStatus, lessonsToCheck, levelFor, totalExp } from "./core/progress.js";
import { loadDictionary, search } from "./dict.js";
import { hideLookup, installLookup } from "./lookup.js";
import { dateParts } from "./core/japanese/dates.js";
import { romaji } from "./core/japanese/romaji.js";
import * as anki from "./io/anki.js";

/* ---------- state ---------- */

const KEY = "ippo.v1";
const OLD_KEYS = ["hidari.v1"]; // earlier name of the app; progress carries over
const DEFAULTS = {
  settings: {
    deck: "",
    targets: { 10: 30, 30: 60, 60: 100 }, // reviews that make up "today's part"
    kanaMode: false,
    romaji: true,
    theme: "system", // system | light | dark
    kanaUrl: "https://realkana.com/",
  },
  grammarIndex: 0, // lessons finished, so also the lesson you're on
  grammarPart: 0, // bookmark inside that lesson
  checks: {}, // lesson number → the days its questions went well
  known: 0, // cards studied in the deck, as of the last time Anki was open
  chapter: 0, // roadmap chapters cleared so far; never goes back down
  saved: [], // words kept from the dictionary: [{ word, reading, meanings }]
  lookedUp: false,
  days: {}, // "2026-12-18": { sessions: [{ length, timed, exp }], notes: [] }
  current: null, // the session in progress
};

function dateKey(d = new Date()) {
  const p = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

function load() {
  let saved = {};
  try {
    const raw = localStorage.getItem(KEY) ?? OLD_KEYS.map((k) => localStorage.getItem(k)).find(Boolean);
    saved = JSON.parse(raw) || {};
  } catch {}
  const s = {
    ...structuredClone(DEFAULTS),
    ...saved,
    settings: {
      ...DEFAULTS.settings,
      ...saved.settings,
      targets: { ...DEFAULTS.settings.targets, ...saved.settings?.targets },
    },
  };
  // A session left open on an earlier day is dropped, not held against you.
  if (s.current && s.current.date !== dateKey()) s.current = null;
  // Follow the current recipe if its timings changed since the session began.
  for (const step of s.current?.steps ?? []) {
    const planned = RECIPES[s.current.length].steps.find(([id]) => id === step.id);
    if (planned) step.minutes = planned[1];
  }
  // A clock left running when the tab closed only counts up to the last time it ticked.
  for (const step of s.current?.steps ?? []) {
    if (step.runningSince) {
      const until = Math.max(step.runningSince, s.current.lastTick ?? step.runningSince);
      step.elapsed += (until - step.runningSince) / 1000;
      step.runningSince = null;
    }
  }
  return s;
}

let state = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(state));
// Another ippo tab saved something: pick it up, or this tab would overwrite it.
addEventListener("storage", (e) => {
  if (e.key !== KEY) return;
  state = load();
  render();
});

const WIDE = matchMedia("(min-width: 981px)"); // room for a side column

const ui = {
  view: state.current ? "session" : "home",
  anki: { status: "checking", decks: [], due: null, reviewed: null, words: null },
  guide: null, // { lesson, part } while reading outside a session
  lessonsOpen: WIDE.matches,
  section: null, // the lesson list's open section; null follows the lesson on screen
  query: "",
  last: null,
};

/* ---------- theme ---------- */

const darkQuery = matchMedia("(prefers-color-scheme: dark)");
const effectiveTheme = () =>
  state.settings.theme === "system" ? (darkQuery.matches ? "dark" : "light") : state.settings.theme;
function applyTheme() {
  document.documentElement.dataset.theme = effectiveTheme();
}
darkQuery.addEventListener("change", () => {
  applyTheme();
  render();
});

/* ---------- helpers ---------- */

const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const fmt = (sec) => {
  const s = Math.max(0, Math.floor(sec));
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

const num = (n) => Number(n).toLocaleString("en-US");

/** Marks Japanese whose meaning here isn't the dictionary's first guess. */
const gloss = (reading, meaning, word = "") =>
  `data-gloss="${esc(`${reading}|${meaning}`)}"${word ? ` data-word="${esc(word)}"` : ""}`;
const datePart = (p) => `<span ${gloss(p.reading, p.meaning, p.word)}>${p.text}</span>`;
function todayJp() {
  const { month, day, weekday } = dateParts(new Date());
  return `${datePart(month)}${datePart(day)}（${datePart(weekday)}）`;
}
const episodeTag = (n, extra = "") => `<span class="ep" ${gloss(`だい${n}わ`, `episode ${n}`, `第${n}話`)}>第${n}話${extra}</span>`;

/** Romaji for a word that has a reading, or is kana already; "" when switched off. */
const romajiOf = (w) => (state.settings.romaji ? romaji(w.reading || w.word) : "");

/** Every day you studied is an episode. */
const episodes = () => Object.values(state.days).filter((d) => d.sessions?.length).length;
const stampedToday = () => Boolean(state.days[dateKey()]?.sessions.length);
const episodeNow = () => (stampedToday() ? episodes() : episodes() + 1);

const activeStep = () => state.current?.steps.find((s) => s.status === "todo");
const elapsed = (step) => step.elapsed + (step.runningSince ? (Date.now() - step.runningSince) / 1000 : 0);
const target = () => state.settings.targets[state.current?.length ?? 30];

function startClock(step) {
  if (step && !STEPS[step.id].untimed && !step.runningSince) step.runningSince = Date.now();
}
function stopClock(step) {
  if (step?.runningSince) {
    step.elapsed = elapsed(step);
    step.runningSince = null;
  }
}

const ICONS = {
  sun: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 2.5v2.2M12 19.3v2.2M2.5 12h2.2M19.3 12h2.2M5.3 5.3l1.6 1.6M17.1 17.1l1.6 1.6M5.3 18.7l1.6-1.6M17.1 6.9l1.6-1.6" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>`,
  moon: `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5Z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>`,
};

/* ---------- progress ---------- */

const statusOf = (i) => lessonStatus(LESSONS[i], i < state.grammarIndex, state.checks[i]);
const learned = () => LESSONS.filter((_, i) => statusOf(i) === "learned").length;
const have = () => ({ words: state.known, lessons: learned(), days: episodes() });
const cleared = () => Math.max(state.chapter, chaptersCleared(have()));
const chapterNow = () => Math.min(cleared(), CHAPTERS.length - 1);

/* ---------- the grammar guide ---------- */

const lessons = new Map(); // lesson number → its JSON, or "failed"
const loads = new Map(); // lesson number → promise that settles once it's in lessons

const fetchLesson = (i) =>
  fetch(`/data/guide/${String(i).padStart(2, "0")}.json`).then((r) => (r.ok ? r.json() : Promise.reject(new Error("no lesson"))));

function loadLesson(i) {
  if (!loads.has(i)) {
    const load = fetchLesson(i).catch(() => "failed");
    loads.set(i, load.then((data) => lessons.set(i, data)));
  }
  return loads.get(i);
}

function lessonText(i) {
  if (!lessons.has(i)) {
    loadLesson(i).then(render);
    return "loading";
  }
  return lessons.get(i);
}

/** Where you're reading: the session and the bookmark share a place, browsing has its own. */
const readingAt = () =>
  ui.view === "guide" && ui.guide ? ui.guide : { lesson: Math.min(state.grammarIndex, LESSONS.length - 1), part: state.grammarPart };

function readTo(lesson, part) {
  const onBookmark = lesson === state.grammarIndex;
  if (part >= LESSONS[lesson].parts) {
    if (onBookmark) {
      state.grammarIndex++;
      state.grammarPart = 0;
    }
    if (ui.view === "guide") ui.guide = { lesson: Math.min(lesson + 1, LESSONS.length - 1), part: 0 };
    ui.section = null;
  } else {
    if (onBookmark) state.grammarPart = part;
    if (ui.view === "guide") ui.guide = { lesson, part };
  }
  save();
}

/* ---------- the grammar check ---------- */

const REVIEWS_PER_SESSION = 2; // older lessons asked about before today's reading

/** Asks about the next lesson in line; with none left, on to reading or the next step. */
async function nextCheck() {
  const s = state.current;
  const lesson = s.toCheck.shift();
  if (lesson === undefined) {
    s.check = null;
    if (s.readingDone) return finishStep("done");
    save();
    return render();
  }
  try {
    const { examples } = await fetchLesson(lesson);
    if (state.current !== s) return; // the session ended meanwhile
    const questions = [...examples].sort(() => Math.random() - 0.5).slice(0, QUESTIONS);
    s.check = { lesson, questions, at: 0, shown: false, missed: 0 };
  } catch {
    return nextCheck(); // it stays due, so it comes back another day
  }
  save();
  showTop(".quiz");
}

function startGrammar() {
  const s = state.current;
  if (s.toCheck) return; // already under way before a reload
  s.toCheck = lessonsToCheck(LESSONS, state.grammarIndex, state.checks, s.date).slice(0, REVIEWS_PER_SESSION);
  if (s.toCheck.length) nextCheck();
}

function answer(gotIt) {
  const s = state.current;
  const c = s.check;
  if (!gotIt) c.missed++;
  c.at++;
  c.shown = false;
  if (c.at < c.questions.length) {
    save();
    return render();
  }
  if (!c.missed) {
    const days = (state.checks[c.lesson] ||= []);
    if (!days.includes(s.date)) days.push(s.date);
    if (statusOf(c.lesson) === "learned") (s.learned ||= []).push(c.lesson);
  }
  nextCheck();
}

/** Draws, then scrolls back up to what's new. Never down: that reads as the page jumping. */
function showTop(selector) {
  render();
  const top = document.querySelector(selector)?.getBoundingClientRect().top ?? 0;
  window.scrollTo({ top: ui.view === "guide" ? 0 : Math.min(scrollY, Math.max(0, scrollY + top - 24)) });
}

/** Waits for the lesson first, so the old text stays until the new one is there. */
const showReader = () => loadLesson(readingAt().lesson).then(() => showTop(".reader"));

/* ---------- anki ---------- */

/** Counts for the roadmap; kept so it still shows when Anki is closed. */
async function countKnown() {
  if (ui.anki.status !== "ok" || !state.settings.deck) return;
  try {
    state.known = await anki.studiedCards(state.settings.deck);
    save();
  } catch {}
}

async function refreshAnki({ connect = false } = {}) {
  const newlyConnected = connect || ui.anki.status !== "ok";
  const a = ui.anki;
  if (connect || a.status !== "ok") {
    a.status = await anki.connect();
    if (a.status !== "ok") return render();
    a.decks = await anki.deckNames().catch(() => []);
    if (!state.settings.deck || !a.decks.includes(state.settings.deck)) {
      const real = a.decks.filter((d) => d !== "Default" && !d.includes("::"));
      if (real.length === 1) {
        state.settings.deck = real[0];
        save();
      }
    }
  }
  try {
    a.reviewed = await anki.reviewedToday();
    a.due = state.settings.deck ? await anki.deckDue(state.settings.deck) : null;
    if (newlyConnected) await countKnown();
  } catch {
    a.status = "offline";
  }
  render();
}

async function loadWords() {
  ui.anki.words = "loading";
  if (ui.anki.status !== "ok") await refreshAnki(); // Anki may have been opened since
  render();
  try {
    ui.anki.words = state.settings.deck ? await anki.wordsToUse(state.settings.deck) : [];
  } catch {
    ui.anki.words = [];
  }
  render();
}

/** The grammar lesson to practice: the one from this session, else the last one finished. */
function lessonToUse() {
  if (state.settings.kanaMode) return null;
  const lesson = LESSONS[state.current?.lesson ?? state.grammarIndex - 1];
  return lesson && lesson.chapter !== "Writing system" ? lesson : null;
}

/* ---------- actions ---------- */

function go(view) {
  const step = activeStep();
  if (ui.view === "session" && view !== "session") {
    stopClock(step); // paused while you're away from the session
    save();
  } else if (view === "session" && ui.view !== "session" && step) {
    startClock(step);
    save();
    if (step.id === "speak" && !ui.anki.words?.length) onStepEnter();
  }
  hideLookup();
  if (view === "guide") {
    ui.guide = { lesson: Math.min(state.grammarIndex, LESSONS.length - 1), part: state.grammarPart };
    ui.section = null;
  }
  if (view === "words") loadDictionary().then(render, render);
  ui.view = view;
  render();
  window.scrollTo({ top: 0 });
}

function startSession(length) {
  state.current = {
    date: dateKey(),
    length,
    steps: RECIPES[length].steps.map(([id, minutes]) => ({
      id: id === "grammar" && state.settings.kanaMode ? "kana" : id,
      minutes,
      status: "todo",
      elapsed: 0,
      runningSince: null,
    })),
  };
  startClock(activeStep());
  save();
  onStepEnter();
  go("session");
}

function finishStep(status) {
  const step = activeStep();
  if (!step) return;
  stopClock(step);
  step.status = status;
  if (step.id === "anki") countKnown();
  const next = activeStep();
  if (next) {
    startClock(next);
    save();
    onStepEnter();
    render();
  } else {
    finishSession();
  }
}

function onStepEnter() {
  const step = activeStep();
  if (step?.id === "speak") loadWords();
  if (step?.id === "anki") refreshAnki();
  if (step?.id === "grammar") startGrammar();
}

function finishSession() {
  const s = state.current;
  if (!s.steps.some((st) => st.status === "done")) {
    state.current = null; // everything was skipped, so there's nothing to stamp
    save();
    return go("home");
  }
  const before = { exp: totalExp(state.days), chapter: state.chapter };
  const day = (state.days[s.date] ||= { sessions: [], notes: [] });
  const timed = Math.round(s.steps.reduce((sum, st) => sum + st.elapsed, 0) / 60);
  const exp = s.steps.reduce((sum, st) => sum + (st.status === "done" ? st.minutes : 0), 0);
  day.sessions.push({ length: s.length, timed, exp });
  state.current = null;
  const chapter = cleared();
  ui.last = {
    length: s.length,
    exp,
    from: levelFor(before.exp),
    to: levelFor(before.exp + exp),
    clearedChapter: chapter > before.chapter ? chapter - 1 : null,
    firstToday: day.sessions.length === 1,
    episode: episodes(),
    learned: s.learned ?? [],
  };
  state.chapter = chapter;
  save();
  go("done");
}

const actions = {
  start: (el) => {
    if (state.current && !confirm("Replace your unfinished session with a new one?")) return;
    startSession(Number(el.dataset.length));
  },
  resume: () => go("session"),
  discard: () => {
    if (!confirm("Discard your unfinished session?")) return;
    state.current = null;
    save();
    render();
  },
  done: () => finishStep("done"),
  skip: () => finishStep("skipped"),
  pause: () => {
    const step = activeStep();
    step.runningSince ? stopClock(step) : startClock(step);
    save();
    render();
  },
  "read-next": () => {
    const { lesson, part } = readingAt();
    const last = part + 1 >= LESSONS[lesson].parts;
    readTo(lesson, part + 1);
    if (last && ui.view === "session") {
      const s = state.current;
      s.lesson = lesson;
      s.readingDone = true;
      s.toCheck = statusOf(lesson) === "read" ? [lesson] : [];
      nextCheck();
    } else showReader();
  },
  "read-back": () => {
    const { lesson, part } = readingAt();
    readTo(lesson, part - 1);
    showReader();
  },
  reveal: () => {
    state.current.check.shown = true;
    save();
    render();
  },
  "got-it": () => answer(true),
  "not-yet": () => answer(false),
  "open-lesson": (el) => {
    const lesson = Number(el.dataset.i);
    ui.guide = { lesson, part: lesson === state.grammarIndex ? state.grammarPart : 0 };
    if (!WIDE.matches) ui.lessonsOpen = false;
    showReader();
  },
  "open-part": (el) => {
    readTo(readingAt().lesson, Number(el.dataset.i));
    showReader();
  },
  "read-stop": () => {
    state.current.lesson = state.grammarIndex;
    finishStep("done");
  },
  "read-retry": () => {
    const { lesson } = readingAt();
    lessons.delete(lesson);
    loads.delete(lesson);
    render();
  },
  forget: (el) => {
    state.saved = state.saved.filter((w) => w.word !== el.dataset.word || w.reading !== el.dataset.reading);
    save();
    render();
  },
  keep: (el) => {
    savedWords.toggle(ui.results[Number(el.dataset.i)]);
  },
  "open-anki": () => anki.openReviews(state.settings.deck).catch(() => {}),
  "retry-anki": () => refreshAnki({ connect: true }),
  "more-words": () => loadWords(),
  theme: () => {
    state.settings.theme = effectiveTheme() === "dark" ? "light" : "dark";
    save();
    applyTheme();
    render();
  },
  quit: () => {
    if (!confirm("Stop this session? It won't be stamped.")) return;
    state.current = null;
    save();
    go("home");
  },
  nav: (el) => go(el.dataset.to),
};

document.addEventListener("click", (e) => {
  const el = e.target.closest("[data-action]");
  if (!el) return;
  e.preventDefault();
  actions[el.dataset.action]?.(el);
});

// "toggle" doesn't bubble, so catch it on the way down.
document.addEventListener(
  "toggle",
  ({ target }) => {
    if (target.matches?.(".lessons")) ui.lessonsOpen = target.open;
    else if (target.dataset?.section && target.open) ui.section = target.dataset.section;
    else if (target.dataset?.section === ui.section) ui.section = "";
  },
  true,
);

document.addEventListener("input", (e) => {
  if (e.target.id === "search") {
    ui.query = e.target.value;
    document.getElementById("results").innerHTML = resultsList();
  }
});

const sameWord = (a) => (b) => a.word === b.word && a.reading === b.reading;
const savedWords = {
  romaji: romajiOf,
  has: (entry) => state.saved.some(sameWord(entry)),
  toggle(entry) {
    if (this.has(entry)) state.saved = state.saved.filter((w) => !sameWord(entry)(w));
    else state.saved.unshift({ word: entry.word, reading: entry.reading, meanings: entry.meanings });
    save();
    if (ui.view === "words") render();
  },
  used() {
    if (state.lookedUp) return;
    state.lookedUp = true; // the tip has done its job
    save();
  },
};
installLookup(savedWords);

document.addEventListener("change", (e) => {
  const el = e.target;
  const s = state.settings;
  if (el.name === "deck") {
    s.deck = el.value;
    ui.anki.due = null;
    countKnown().then(() => refreshAnki());
  } else if (el.name?.startsWith("target-")) {
    s.targets[el.name.slice(7)] = Math.max(1, Math.round(Number(el.value) || 1));
  } else if (el.name === "kanaMode") {
    s.kanaMode = el.checked;
  } else if (el.name === "romaji") {
    s.romaji = el.checked;
  } else if (el.name === "theme") {
    s.theme = el.value;
    applyTheme();
  } else if (el.name === "grammarIndex") {
    state.grammarIndex = Number(el.value);
    state.grammarPart = 0;
  } else if (el.name === "kanaUrl") {
    s.kanaUrl = el.value.trim() || DEFAULTS.settings.kanaUrl;
  } else return;
  save();
  render();
});

/* ---------- views ---------- */

function header() {
  const a = ui.anki.status;
  const label = { ok: "Anki connected", checking: "Looking for Anki", offline: "Anki not running", denied: "Anki blocked this page" }[a];
  const dark = effectiveTheme() === "dark";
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

const chapterName = (c) => `<span class="jp" ${gloss(c.reading, c.name)}>${c.jp}</span>`;

function goalRows(chapter) {
  return `<ul class="goals">${goalsOf(chapter, have())
    .map(
      (g) => `<li class="${g.done ? "met" : ""}">
        <span>${g.name}</span><span class="n">${g.done ? "✓ " : ""}${num(g.now)} / ${num(g.need)}</span>
        <div class="progress ${g.done ? "full" : ""}"><span style="width:${(g.now / g.need) * 100}%"></span></div></li>`,
    )
    .join("")}</ul>`;
}

/** Level and current chapter, like a status window in an RPG. */
function statusCard() {
  const lv = levelFor(totalExp(state.days));
  const c = CHAPTERS[chapterNow()];
  return `
    <section class="status">
      <div class="lv">
        <span class="lv-n">Lv. <b>${lv.level}</b></span>
        <div class="progress exp"><span style="width:${(lv.into / lv.need) * 100}%"></span></div>
        <span class="cap">${lv.into} / ${lv.need} EXP</span>
      </div>
      <p class="chapter-name"><span class="no">${c.no}</span> ${chapterName(c)} <span class="muted">${c.name}</span></p>
      ${goalRows(chapterNow())}
      <button class="link" data-action="nav" data-to="roadmap">See the whole road</button>
    </section>`;
}

function roadmapView() {
  const done = cleared();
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
            ${where === "past" ? "" : goalRows(i)}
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
        <button class="btn primary" data-action="resume">Resume</button>
      </div>
    </section>`;
}

function homeView() {
  const at = Math.min(state.grammarIndex, LESSONS.length - 1);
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
      ${[10, 30, 60]
        .map((len) => {
          const r = RECIPES[len];
          return `
          <button class="choice" data-action="start" data-length="${len}">
            <span class="mins">${len}<small>min</small></span>
            <span class="name">${r.name} <span class="jp">${r.jp}</span></span>
            <span class="steps">${r.steps
              .map(([id]) => `<i>${esc((id === "grammar" && state.settings.kanaMode ? STEPS.kana : STEPS[id]).title)}</i>`)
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
  const over = elapsed(step) >= step.minutes * 60;
  return `
    <div class="timer ${over ? "over" : ""}">
      <span data-timer>${fmt(elapsed(step))}</span><span class="of">/ ${step.minutes}:00</span>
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
          <div class="row"><button class="btn primary" data-action="done">Done</button>
          <button class="btn ghost" data-action="retry-anki">Connect Anki</button></div>`;
      }
      const reviewed = a.reviewed ?? 0;
      const pct = Math.min(100, Math.round((reviewed / goal) * 100));
      const reached = reviewed >= goal;
      return `
        <div class="progress ${reached ? "full" : ""}"><span style="width:${pct}%"></span></div>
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
        <div class="row"><button class="btn primary" data-action="done">Done</button>
        <button class="btn ghost" data-action="nav" data-to="guide">Pick a lesson</button></div>`;
    case "kana":
      return `
        <p class="hint">Hiragana and katakana until they're quick again.</p>
        <div class="row">
          <a class="btn ghost" href="${esc(s.kanaUrl)}" target="_blank" rel="noopener">Open kana drill ↗</a>
          <button class="btn primary" data-action="done">Done</button>
        </div>`;
    case "speak": {
      const list = a.words;
      const lesson = lessonToUse();
      const ready = Array.isArray(list) && list.length > 0;
      let words = "";
      if (list === "loading") words = `<p class="muted">…</p>`;
      else if (ready)
        words = `<ul class="words">${list
          .map(
            (w) => `<li><span class="jp">${esc(w.word)}</span>${w.reading ? `<small class="jp">${esc(w.reading)}</small>` : ""}${romajiOf(w) ? `<small class="romaji">${esc(romajiOf(w))}</small>` : ""}<small>${esc(w.meaning)}</small></li>`,
          )
          .join("")}</ul>`;
      return `
        ${words}
        <p class="hint">${ready || list === "loading" ? "Say a new sentence with each word." : "Pick 3 words from today's cards and say a new sentence with each."}</p>
        ${lesson ? `<p class="hint">Try to use: <em>${esc(lesson.title)}</em></p>` : ""}
        <div class="row">
          <button class="btn primary" data-action="done">Done</button>
          ${ready ? `<button class="btn ghost" data-action="more-words">Other words</button>` : list === "loading" ? "" : `<button class="btn ghost" data-action="more-words">Get words from Anki</button>`}
        </div>`;
    }
    case "immerse": {
      const { text, links } = CHAPTERS[chapterNow()].enjoy;
      return `
        <p class="enjoy">${esc(text)}</p>
        <div class="row">
          <button class="btn primary" data-action="done">Done</button>
          ${links.map(([name, url]) => `<a class="btn ghost" href="${esc(url)}" target="_blank" rel="noopener">${esc(name)} ↗</a>`).join("")}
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
             <div class="row"><button class="btn primary" data-action="got-it">Got it</button><button class="btn ghost" data-action="not-yet">Not yet</button></div>`
          : `<p class="hint">Say it in Japanese. Close counts.</p>
             <div class="row"><button class="btn primary" data-action="reveal">Show answer</button></div>`
      }
    </section>`;
}

function reader() {
  const { lesson, part } = readingAt();
  const { chapter, title, parts } = LESSONS[lesson];
  const inSession = ui.view === "session";
  const data = lessonText(lesson);
  const head = `
    <p class="lesson"><span class="muted">${esc(chapter)} · ${lesson + 1}/${LESSONS.length}</span><strong>${esc(title)}</strong></p>
    <div class="pips" role="img" aria-label="Part ${part + 1} of ${parts}">${Array.from({ length: parts }, (_, i) => `<i class="${i <= part ? "on" : ""}"></i>`).join("")}</div>`;
  if (data === "loading") return `<article class="reader">${head}<p class="muted">…</p></article>`;
  if (data === "failed")
    return `<article class="reader">${head}<p>The lesson didn't load. Is ippo still running?</p>
      <div class="row"><button class="btn ghost" data-action="read-retry">Try again</button></div></article>`;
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
        ${inSession ? `<button class="btn ghost" data-action="read-stop">Stop here for today</button>` : ""}
        ${part > 0 ? `<button class="link" data-action="read-back">Previous part</button>` : ""}
      </div>
      <p class="credit">From <a href="https://guidetojapanese.org/learn/grammar" target="_blank" rel="noopener">Tae Kim's Guide to Learning Japanese</a>,
        <a href="https://creativecommons.org/licenses/by-nc-sa/3.0/us/" target="_blank" rel="noopener">CC BY-NC-SA 3.0</a>. Reformatted into short parts.</p>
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
  const at = readingAt().lesson;
  const open = ui.section ?? LESSONS[at].chapter;
  const sections = [...new Set(LESSONS.map((l) => l.chapter))];
  const item = (l, i) => {
    const status = statusOf(i);
    const [mark, name] = MARKS[status];
    return `<li><button class="pick ${status}" ${i === at ? 'aria-current="true"' : ""} data-action="open-lesson" data-i="${i}">
      <span class="mark" ${name ? `title="${name}" role="img" aria-label="${name}"` : ""}>${mark}</span><span>${esc(l.title)}</span></button></li>`;
  };
  return `
    <details class="lessons" ${ui.lessonsOpen ? "open" : ""}>
      <summary>Lessons <span class="muted">${learned()} learned of ${LESSONS.length}</span></summary>
      <div>${sections
        .map((name) => {
          const own = LESSONS.flatMap((l, i) => (l.chapter === name ? [i] : []));
          const done = own.filter((i) => statusOf(i) === "learned").length;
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
  return `<li><div><b class="jp">${esc(w.word)}</b>${w.reading ? `<span class="jp">${esc(w.reading)}</span>` : ""}${romajiOf(w) ? `<span class="romaji">${esc(romajiOf(w))}</span>` : ""}<p>${esc(w.meanings.join(" / "))}</p></div>${button}</li>`;
}

function resultsList() {
  ui.results = search(ui.query);
  if (!ui.query.trim()) return "";
  if (!ui.results.length) return `<p class="muted">Nothing found for “${esc(ui.query)}”.</p>`;
  return `<ul class="word-list">${ui.results
    .map((w, i) => wordRow(w, `<button class="btn ghost sm" data-action="keep" data-i="${i}">${savedWords.has(w) ? "Remove" : "Save"}</button>`))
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
    <p class="credit">Dictionary: <a href="https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project" target="_blank" rel="noopener">JMdict</a> by the EDRDG,
      <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>.</p>`;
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
          ${[10, 30, 60]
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

function render() {
  const view = { home: homeView, session: sessionView, done: doneView, settings: settingsView, roadmap: roadmapView, guide: guideView, words: wordsView }[ui.view];
  const active = document.activeElement;
  const focused = active?.id ? `#${active.id}` : active?.name ? `[name="${active.name}"]` : "";
  const caret = focused && active.type === "text" ? active.selectionStart : null;
  const listAt = document.querySelector(".lessons > div")?.scrollTop;
  root.innerHTML = header() + `<main class="view view-${ui.view}">${view()}</main>`;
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
}

// Ticking clock, without redrawing the whole page.
setInterval(() => {
  const step = activeStep();
  const el = document.querySelector("[data-timer]");
  if (step?.runningSince) {
    state.current.lastTick = Date.now();
    if (Date.now() % 10000 < 1000) save(); // about every 10 s
  }
  if (!step || !el) return;
  el.textContent = fmt(elapsed(step));
  if (elapsed(step) >= step.minutes * 60 && !el.closest(".timer").classList.contains("over")) render();
}, 1000);

// While the Anki step is open, keep the review count fresh.
setInterval(() => {
  if (ui.view === "session" && activeStep()?.id === "anki" && ui.anki.status === "ok") refreshAnki();
}, 5000);

applyTheme();
if (ui.view === "session") startClock(activeStep());
render();
refreshAnki({ connect: true }).then(() => {
  if (ui.view === "session") onStepEnter();
});
