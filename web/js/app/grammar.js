// Reading the guide, and the test that comes after a lesson.
import { LESSONS } from "../../data/guide/index.js";
import { choose, isOver, newCheck, nextQuestion, recordCheck, setAside } from "../domain/check.js";
import { withoutCelebrating } from "../domain/milestones.js";
import { kanaOf, lessonsToCheck, wasTested } from "../domain/progress.js";
import { bookmark, isAtBookmark, isPastEnd, moveBookmark, opening, settle, skipKnown } from "../domain/reading.js";

const REVIEWS_PER_SESSION = 2; // older lessons asked about before today's reading

/** Where you're reading: a session reads at the bookmark, browsing has its own place. */
export const readingAt = ({ state, ui }) => (ui.view === "guide" && ui.guide ? ui.guide : bookmark(state, LESSONS));

/** loadLesson: from io/data.js. finishStep: ends the session's grammar step. today: app/today.js. */
export function createGrammar({ state, ui, date, update }, { loadLesson, finishStep, today, go }) {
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
    const next = settle(place, LESSONS, state.already);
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

  const isDue = (lesson) => lessonsToCheck(state, LESSONS, date(), lesson + 1).includes(lesson);

  function turnPage(by) {
    const read = here();
    const place = { lesson: read.lesson, part: read.part + by };
    // A part you've read only counts at the bookmark, so leafing through old lessons doesn't.
    const fresh = by > 0 && isAtBookmark(state, read);
    if (isPastEnd(place, LESSONS)) return finishLesson(place, fresh ? read : null);
    turnTo(place);
    if (fresh) today.did("read", read);
  }

  /** After a lesson comes its test. The last part only counts as read once that's taken. */
  async function finishLesson(place, read) {
    const { lesson } = place;
    const session = ui.view === "session" ? state.current : null;
    today.begin(); // the day's plan is made before the bookmark moves on
    const check = isDue(lesson) ? await checkFor(lesson, true) : null;
    if (session && (state.current !== session || session.readingDone)) return;
    if (check || session) update(() => moveBookmark(state, place, LESSONS));
    if (read) check ? today.did("started") : today.did("read", read);
    if (session) {
      update(() => {
        Object.assign(session, { check, lesson, readingDone: true });
        ui.scroll = "quiz";
      });
      if (!check) finishStep("done");
    } else if (check) {
      show(check);
      go("check");
    } else turnTo(place);
  }

  /* ---------- the test ---------- */

  /** Puts a test on its own screen, or takes it off. One you're halfway through is kept. */
  const show = (check) =>
    update(() => {
      setAside(state, state.today.check);
      state.today.check = check;
    });

  /** The test you left halfway or a new one, or null when the lesson doesn't load. read: whether you come from reading it. */
  async function checkFor(lesson, read = false) {
    const kept = state.halfway[lesson];
    if (kept) return { ...structuredClone(kept), read, practice: wasTested(state, lesson, date()) };
    return loadLesson(lesson).then(
      ({ examples }) => ({ ...newCheck(lesson, LESSONS[lesson], examples, state, date()), read }),
      () => null,
    );
  }

  /** What's being asked belongs to the session, or to today's plan on the test's own screen. */
  const asking = () => (ui.view === "check" ? state.today : state.current);

  /** The first lesson in line that loads. One that doesn't stays due for another day. */
  async function nextCheck(line) {
    for (const [i, lesson] of line.entries()) {
      const check = await checkFor(lesson);
      if (check) return { check, toCheck: line.slice(i + 1) };
    }
    return { check: null, toCheck: [] };
  }

  /** Asks about older lessons before today's reading. */
  async function start() {
    const session = state.current;
    if (session.toCheck) return; // already under way before a reload
    const line = lessonsToCheck(state, LESSONS, session.date).slice(0, REVIEWS_PER_SESSION);
    update(() => (session.toCheck = line));
    const next = await nextCheck(line);
    if (state.current !== session) return; // the session ended meanwhile
    update(() => {
      Object.assign(session, next);
      if (next.check) ui.scroll = "quiz";
    });
  }

  function next(gotIt) {
    const holder = asking();
    const { check } = holder;
    update(() => {
      nextQuestion(check, gotIt);
      if (!isOver(check)) return;
      if (recordCheck(state, check, holder.date, LESSONS)) (holder.learned ||= []).push(check.lesson);
      ui.scroll = "quiz";
    });
    if (!isOver(check)) return;
    today.did(check.practice ? "practice" : "check", { lesson: check.lesson }); // a test is done for the day, well or not
  }

  /** Away from a test: on with the session, or to where you want. */
  async function leaveCheck(to = "home") {
    const holder = asking();
    if (holder === state.current) {
      const following = await nextCheck(holder.toCheck ?? []);
      if (state.current !== holder) return;
      update(() => {
        setAside(state, holder.check);
        Object.assign(holder, following);
      });
      if (!following.check && holder.readingDone) finishStep("done");
      return;
    }
    show(null);
    go(to);
  }

  async function again() {
    const holder = asking();
    const { lesson, read } = holder.check;
    const check = await checkFor(lesson, read);
    if (check) update(() => (holder.check = check));
  }

  /** The test of one lesson, from today's plan. */
  async function ask(lesson) {
    today.begin();
    const { check } = state.today;
    const isUnderWay = check?.lesson === lesson && check.questions && !isOver(check);
    if (!isUnderWay) show(null);
    go("check");
    if (isUnderWay) return;
    const fresh = await checkFor(lesson);
    update(() => (state.today.check = fresh ?? { lesson, failed: true }));
  }

  /** "I already know this", for hiragana or katakana. Taking it back brings the lesson's test back. */
  function setKnown(script, isKnown) {
    const lesson = LESSONS.findIndex((l) => kanaOf(l) === script);
    const others = state.already.filter((i) => i !== lesson);
    update(() =>
      withoutCelebrating(state, LESSONS, () => {
        state.already = isKnown ? [...others, lesson] : others;
        skipKnown(state);
      }),
    );
    if (isKnown) today.without(lesson);
  }

  return {
    start,
    /** The session moves on from grammar, maybe in the middle of a test. */
    stop: () =>
      update(() => {
        setAside(state, state.current.check);
        state.current.check = null;
      }),
    setKnown,
    /** The same, said from the lesson or its test: on to what comes next. */
    skipKana(script) {
      const { lesson } = here();
      setKnown(script, true);
      if (ui.view === "check") go("home");
      else turnTo({ lesson, part: LESSONS[lesson].parts });
    },
    ask,
    again,
    next,
    leaveCheck,
    turnPage,
    choose: (option) => update(() => choose(asking().check, option)),
    reveal: () => update(() => (asking().check.shown = true)),
    /** Reads just the one part that's on today's plan. */
    finishPart() {
      const { lesson, part } = here();
      update(() => moveBookmark(state, { lesson, part: part + 1 }, LESSONS));
      today.did("read", { lesson, part });
      go("home");
    },
    openPart: (part) => turnTo({ lesson: here().lesson, part }),
    openLesson: (lesson) => turnTo(opening(state, lesson)),
    /** Makes sure the lesson on screen has its text. */
    preload: () => load(here().lesson),
    retry: () => update(() => delete ui.lessons[here().lesson]),
    stopReading() {
      update(() => (state.current.lesson = state.grammarIndex));
      finishStep("done");
    },
    /** At the bookmark, or where you were if you came back. */
    openGuide: ({ isBack }) =>
      (isBack && ui.guide) ||
      update(() => {
        ui.guide = bookmark(state, LESSONS);
        ui.section = null;
      }),
  };
}
