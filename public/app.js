import { RECIPES, STEPS, TAE_KIM } from "./content.js";
import * as anki from "./anki.js";

/* ---------- state ---------- */

const KEY = "ippo.v1";
const OLD_KEYS = ["hidari.v1"]; // earlier name of the app; progress carries over
const DEFAULTS = {
  settings: {
    deck: "",
    targets: { 10: 30, 30: 60, 60: 100 }, // reviews that make up "today's part"
    kanaMode: false,
    theme: "system", // system | light | dark
    grammarUrl: "https://guidetojapanese.org/learn/grammar",
    kanaUrl: "https://realkana.com/",
  },
  grammarIndex: 0,
  days: {}, // "2026-12-18": { sessions: [{ length, timed }], notes: [] }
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

const ui = {
  view: state.current ? "session" : "home",
  anki: { status: "checking", decks: [], due: null, reviewed: null, sentences: null },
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

const WEEKDAY_JP = ["日", "月", "火", "水", "木", "金", "土"];
const num = (n) => Number(n).toLocaleString("en-US");
const todayJp = (d = new Date()) => `${d.getMonth() + 1}月${d.getDate()}日（${WEEKDAY_JP[d.getDay()]}）`;

/** Every day you studied is an episode. */
const episodes = () => Object.values(state.days).filter((d) => d.sessions?.length).length;
const stampedToday = () => Boolean(state.days[dateKey()]?.sessions.length);
const episodeNow = () => (stampedToday() ? episodes() : episodes() + 1);

const activeStep = () => state.current?.steps.find((s) => s.status === "todo");
const elapsed = (step) => step.elapsed + (step.runningSince ? (Date.now() - step.runningSince) / 1000 : 0);
const target = () => state.settings.targets[state.current?.length ?? 30];

function startClock(step) {
  if (step && !step.runningSince) step.runningSince = Date.now();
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

/* ---------- anki ---------- */

async function refreshAnki({ connect = false } = {}) {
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
  } catch {
    a.status = "offline";
  }
  render();
}

async function loadSentences() {
  ui.anki.sentences = "loading";
  render();
  try {
    ui.anki.sentences = await anki.sentencesToSpeak(state.settings.deck);
  } catch {
    ui.anki.sentences = [];
  }
  render();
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
    if (step.id === "speak" && !Array.isArray(ui.anki.sentences)) onStepEnter();
  }
  ui.view = view;
  render();
  window.scrollTo({ top: 0 });
}

function startSession(length) {
  state.current = {
    date: dateKey(),
    length,
    note: "",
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
  if (step?.id === "speak" && ui.anki.status === "ok" && state.settings.deck) loadSentences();
  if (step?.id === "anki") refreshAnki();
}

function finishSession() {
  const s = state.current;
  const day = (state.days[s.date] ||= { sessions: [], notes: [] });
  const timed = Math.round(s.steps.reduce((sum, st) => sum + st.elapsed, 0) / 60);
  day.sessions.push({ length: s.length, timed });
  if (s.note.trim()) day.notes.push(s.note.trim());
  ui.last = { length: s.length, timed, firstToday: day.sessions.length === 1, episode: episodes() };
  state.current = null;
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
  "grammar-read": () => {
    state.grammarIndex = Math.min(state.grammarIndex + 1, TAE_KIM.length - 1);
    finishStep("done");
  },
  "grammar-partial": () => finishStep("done"),
  "open-anki": () => anki.openReviews(state.settings.deck).catch(() => {}),
  "retry-anki": () => refreshAnki({ connect: true }),
  "more-sentences": () => loadSentences(),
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

document.addEventListener("input", (e) => {
  if (e.target.id === "note" && state.current) {
    state.current.note = e.target.value;
    save();
  }
});

document.addEventListener("change", (e) => {
  const el = e.target;
  const s = state.settings;
  if (el.name === "deck") {
    s.deck = el.value;
    ui.anki.due = null;
    refreshAnki();
  } else if (el.name?.startsWith("target-")) {
    s.targets[el.name.slice(7)] = Math.max(1, Math.round(Number(el.value) || 1));
  } else if (el.name === "kanaMode") {
    s.kanaMode = el.checked;
  } else if (el.name === "theme") {
    s.theme = el.value;
    applyTheme();
  } else if (el.name === "grammarIndex") {
    state.grammarIndex = Number(el.value);
  } else if (el.name === "grammarUrl" || el.name === "kanaUrl") {
    s[el.name] = el.value.trim() || DEFAULTS.settings[el.name];
  } else return;
  save();
  render();
});

/* ---------- views ---------- */

function header() {
  const a = ui.anki.status;
  const label = { ok: "Anki connected", checking: "Looking for Anki", offline: "Anki not running", denied: "Anki blocked this page" }[a];
  const dark = effectiveTheme() === "dark";
  return `
    <header class="top">
      <button class="brand" data-action="nav" data-to="home" aria-label="ippo, home">
        <span class="brand-mark">歩</span><span class="brand-word">ippo</span>
      </button>
      <nav>
        <span class="anki-dot ${a}" title="${label}" role="status" aria-label="${label}"><i></i>Anki</span>
        <button class="icon" data-action="theme" aria-label="${dark ? "Switch to light mode" : "Switch to dark mode"}" title="${dark ? "Light mode" : "Dark mode"}">${dark ? ICONS.sun : ICONS.moon}</button>
        <button class="link ${ui.view === "settings" ? "on" : ""}" data-action="nav" data-to="settings">Settings</button>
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
        <h2>${now.toLocaleString("en-US", { month: "long" })} <span class="jp">${now.getMonth() + 1}月</span></h2>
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
  const lesson = TAE_KIM[state.grammarIndex];
  const done = stampedToday();
  return `
    <section class="hello">
      <p class="date"><span class="ep">第${episodeNow()}話</span><span class="jp">${todayJp()}</span></p>
      <h1>${state.current ? "Pick up where you left off?" : done ? "Done for today." : "How long today?"}</h1>
      ${done && !state.current ? `<p class="sub">Another session counts as <span class="jp">おまけ</span>, a bonus.</p>` : ""}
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

    <p class="next-up">
      <span class="label">${state.settings.kanaMode ? "Kana mode" : "Grammar"}</span>
      ${
        state.settings.kanaMode
          ? `<span>Drilling kana instead of grammar</span>`
          : `<span>${esc(lesson.title)}</span><span class="muted">${state.grammarIndex + 1}/${TAE_KIM.length}</span>`
      }
    </p>
    </div>
    <aside class="col-side">${calendar()}</aside>
    </div>`;
}

function timerRow(step) {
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
    case "grammar": {
      const lesson = TAE_KIM[state.grammarIndex];
      return `
        <p class="lesson"><span class="muted">${esc(lesson.chapter)} · ${state.grammarIndex + 1}/${TAE_KIM.length}</span><strong>${esc(lesson.title)}</strong></p>
        <p class="hint">Read it once. Don't try to memorize it.</p>
        <div class="row">
          <a class="btn ghost" href="${esc(s.grammarUrl)}" target="_blank" rel="noopener">Open Tae Kim ↗</a>
          <button class="btn primary" data-action="grammar-read">Finished lesson</button>
        </div>
        <button class="link" data-action="grammar-partial">Not finished, keep it for next time</button>`;
    }
    case "kana":
      return `
        <p class="hint">Hiragana and katakana until they're quick again.</p>
        <div class="row">
          <a class="btn ghost" href="${esc(s.kanaUrl)}" target="_blank" rel="noopener">Open kana drill ↗</a>
          <button class="btn primary" data-action="done">Done</button>
        </div>`;
    case "speak": {
      const list = a.sentences;
      let body = `<p class="hint">Pick 3 sentences from today's cards.</p>`;
      if (list === "loading") body = `<p class="muted">…</p>`;
      else if (Array.isArray(list) && list.length)
        body = `<ul class="bubbles">${list
          .map((x) => `<li><span class="jp">${esc(x.jp)}</span>${x.meaning ? `<small>${esc(x.meaning)}</small>` : ""}</li>`)
          .join("")}</ul>`;
      return `
        ${body}
        <p class="hint">Each one out loud, 3×. Copy the card audio. Then one sentence of your own.</p>
        <div class="row">
          <button class="btn primary" data-action="done">Done</button>
          ${Array.isArray(list) && list.length ? `<button class="btn ghost" data-action="more-sentences">Shuffle</button>` : ""}
        </div>`;
    }
    case "immerse":
      return `
        <p class="hint">Something Japanese you actually enjoy. Japanese subs if you can.</p>
        <input id="note" class="input" type="text" maxlength="200" aria-label="What did you watch or read? (optional)" placeholder="What did you watch? (optional)" value="${esc(state.current.note)}">
        <div class="row"><button class="btn primary" data-action="done">Done</button></div>`;
  }
  return "";
}

function sessionView() {
  const s = state.current;
  if (!s) return homeView();
  const r = RECIPES[s.length];
  const active = activeStep();
  return `
    <section class="hello">
      <p class="date"><span class="ep">第${episodeNow()}話</span>${r.name} · ${s.length} min</p>
      <h1>${active ? esc(STEPS[active.id].title) : ""} <span class="jp h1-jp">${active ? STEPS[active.id].jp : ""}</span></h1>
    </section>
    <ol class="steps-list">
      ${s.steps
        .map((step, i) => {
          const info = STEPS[step.id];
          const isActive = step === active;
          return `
          <li class="step ${step.status} ${isActive ? "active" : ""}">
            <div class="step-head">
              <span class="num">${step.status === "done" ? "✓" : step.status === "skipped" ? "–" : i + 1}</span>
              <span class="t">${esc(info.title)}</span>
              ${isActive ? `<button class="link skip" data-action="skip">Skip</button>` : `<span class="m">${step.minutes} min</span>`}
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
  const l = ui.last || { length: 30, timed: 0, firstToday: true, episode: episodes() };
  const r = RECIPES[l.length];
  return `
    <section class="done-view">
      <div class="hanko" aria-hidden="true">済</div>
      <p class="ep big">第${l.episode}話${l.firstToday ? "" : " · おまけ"}</p>
      <h1 class="jp">おつかれさま</h1>
      <p class="muted">${r.name} · ${l.timed ? `${l.timed} min` : `${l.length} min`}</p>
      <button class="btn primary" data-action="nav" data-to="home">Home</button>
      <span class="tsuzuku" aria-hidden="true">つづく</span>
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
          <select name="grammarIndex">${TAE_KIM.map(
            (l, i) => `<option value="${i}" ${i === state.grammarIndex ? "selected" : ""}>${i + 1}. ${esc(l.title)}</option>`,
          ).join("")}</select></label>
        <label class="field"><span>Guide link</span><input type="url" name="grammarUrl" value="${esc(s.grammarUrl)}"></label>
      </div>
      <div class="group">
        <h2>Kana</h2>
        <label class="check"><input type="checkbox" name="kanaMode" ${s.kanaMode ? "checked" : ""}> Drill kana instead of grammar</label>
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
  const view = { home: homeView, session: sessionView, done: doneView, settings: settingsView }[ui.view];
  const active = document.activeElement;
  const focused = active?.id;
  const caret = focused && active.type === "text" ? active.selectionStart : null;
  root.innerHTML = header() + `<main class="view view-${ui.view}">${view()}</main>`;
  const again = focused && document.getElementById(focused);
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
