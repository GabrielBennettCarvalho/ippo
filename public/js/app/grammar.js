// Reading the guide, and the questions that come after a lesson.
import { LESSONS } from "../../data/guide/index.js";
import { answerCheck, newCheck, recordCheck } from "../core/check.js";
import { lessonStatus, lessonsToCheck } from "../core/progress.js";
import { bookmark, isPastEnd, moveBookmark, opening, settle } from "../core/reading.js";

const REVIEWS_PER_SESSION = 2; // older lessons asked about before today's reading

/** Where you're reading: a session reads at the bookmark, browsing has its own place. */
export const readingAt = ({ state, ui }) => (ui.view === "guide" && ui.guide ? ui.guide : bookmark(state, LESSONS));

/** loadLesson: from io/data.js. finishStep: ends the session's grammar step. */
export function createGrammar({ state, ui, update }, { loadLesson, finishStep }) {
  const here = () => readingAt({ state, ui });

  async function load(lesson) {
    if (ui.lessons[lesson]) return;
    const text = await loadLesson(lesson).catch(() => "failed");
    update(() => (ui.lessons[lesson] = text));
  }

  /* ---------- turning pages ---------- */

  let wanted = null;

  /** Waits for the lesson first, so the old text stays until the new one is there. */
  async function turnTo(place) {
    const next = settle(place, LESSONS);
    wanted = next;
    await load(next.lesson);
    if (wanted !== next) return; // you went elsewhere meanwhile
    update(() => {
      moveBookmark(state, place, LESSONS);
      if (next.lesson !== place.lesson) ui.section = null;
      if (ui.view === "guide") ui.guide = next;
      ui.scroll = "reader";
    });
  }

  function turnPage(by) {
    const { lesson, part } = here();
    const place = { lesson, part: part + by };
    if (ui.view === "session" && isPastEnd(place, LESSONS)) finishLesson(place);
    else turnTo(place);
  }

  /* ---------- the check ---------- */

  /** A check for the first lesson in line that loads. One that doesn't stays due for another day. */
  async function nextCheck(line) {
    for (const [i, lesson] of line.entries()) {
      try {
        const { examples } = await loadLesson(lesson);
        return { check: newCheck(lesson, examples), toCheck: line.slice(i + 1) };
      } catch {}
    }
    return { check: null, toCheck: [] };
  }

  /** Asks about older lessons before today's reading. */
  async function start() {
    const session = state.current;
    if (session.toCheck) return; // already under way before a reload
    const line = lessonsToCheck(LESSONS, state.grammarIndex, state.checks, session.date).slice(0, REVIEWS_PER_SESSION);
    update(() => (session.toCheck = line));
    const next = await nextCheck(line);
    if (state.current !== session) return; // the session ended meanwhile
    update(() => {
      Object.assign(session, next);
      if (next.check) ui.scroll = "quiz";
    });
  }

  async function finishLesson(place) {
    const session = state.current;
    const { lesson } = place;
    const isDue = lessonStatus(LESSONS[lesson], true, state.checks[lesson]) === "read";
    const next = await nextCheck(isDue ? [lesson] : []);
    if (state.current !== session || session.readingDone) return;
    update(() => {
      moveBookmark(state, place, LESSONS);
      Object.assign(session, next, { lesson, readingDone: true });
      ui.scroll = "quiz";
    });
    if (!next.check) finishStep("done");
  }

  async function answer(gotIt) {
    const session = state.current;
    const { check } = session;
    if (check.at + 1 < check.questions.length) return update(() => answerCheck(check, gotIt));

    const next = await nextCheck(session.toCheck);
    if (state.current !== session || session.check !== check) return;
    update(() => {
      answerCheck(check, gotIt);
      if (recordCheck(state, check, session.date, LESSONS)) (session.learned ||= []).push(check.lesson);
      Object.assign(session, next);
      ui.scroll = "quiz";
    });
    if (!next.check && session.readingDone) finishStep("done");
  }

  return {
    start,
    answer,
    turnPage,
    openPart: (part) => turnTo({ lesson: here().lesson, part }),
    openLesson: (lesson) => turnTo(opening(state, lesson)),
    /** Makes sure the lesson on screen has its text. */
    preload: () => load(here().lesson),
    retry: () => update(() => delete ui.lessons[here().lesson]),
    reveal: () => update(() => (state.current.check.shown = true)),
    stopReading() {
      update(() => (state.current.lesson = state.grammarIndex));
      finishStep("done");
    },
    openGuide: () =>
      update(() => {
        ui.guide = bookmark(state, LESSONS);
        ui.section = null;
      }),
  };
}
