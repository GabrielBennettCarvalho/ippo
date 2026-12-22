// Keeps up with today's plan. Nothing has to be started: reading, speaking, tests and Anki all count by themselves.
import { LESSONS } from "../../data/guide/index.js";
import { SAVE_CLOCK_EVERY, stopClock } from "../domain/session.js";
import { activeItem, dropCheck, fillRun, hasOpen, isEarned, leave, newRun, newsOf, rest, runOf, settleRun, stampRun, swapExtra, tickOff, wake } from "../domain/today.js";
import { SCREENS } from "./navigation.js";

const NOTICE_EVERY = 5_000; // ms; a moving mouse would otherwise save all the time
const RETRY_EVERY = 6; // polls; looking for Anki while it's closed

/** What Anki says about today, or null when it can't be asked. */
export function ankiToday({ anki }) {
  if (anki.status !== "ok" || anki.reviewed === null) return null;
  const { due } = anki;
  return { reviewed: anki.reviewed, left: due ? due.review + due.learn + due.fresh : Infinity };
}

/** Today's list as it stands, or as it will be once you begin. */
export const todaysRun = ({ state, ui }, date) => runOf(state, date) ?? newRun(state, LESSONS, date, ankiToday(ui));

export function createToday({ state, ui, now, date, update, record }, { anki, go }) {
  const time = () => now().getTime();
  const begun = () => runOf(state, date());
  const list = () => todaysRun({ state, ui }, date());
  const begin = () => (state.today = list());
  let seen = null; // reviews Anki had counted when last asked
  let polls = 0;
  let polling = false;

  /** Whether the screen you're on counts as studying. */
  const studying = () => SCREENS[ui.view].study;

  /** Changes the list, then sees what that finished and what comes next. */
  function change(what) {
    update(() => {
      const run = begin();
      what?.(run);
      // A session stamps the day itself when it ends. Two stamps for the same work would count it twice.
      if (ui.view === "session") fillRun(state, run, LESSONS, ankiToday(ui));
      else settleRun(state, run, LESSONS, ankiToday(ui), time());
    });
    if (ui.view === "home") today.celebrate();
  }

  const today = {
    begin: () => update(begin),
    has: (id) => hasOpen(list(), id),
    /** Something was done. Ticks it off if it's on the list; it counts either way. */
    did: (id, about) =>
      change((run) => {
        if (studying()) wake(run, time());
        tickOff(run, id, about);
      }),
    tick: (i) => today.did(list().items[i].id),
    swap: () => change((run) => swapExtra(run, state, LESSONS, ankiToday(ui))),
    /** A lesson that doesn't need its test any more. */
    without: (lesson) => begun() && change((run) => dropCheck(run, lesson, state, LESSONS, ankiToday(ui))),
    /** The finish screen, if there's something new to show on it. */
    celebrate() {
      const run = begun();
      if (!run) return;
      let news;
      update(() => {
        stampRun(state, run, time()); // earned in a session that was stopped
        news = newsOf(state, run, LESSONS);
        if (news) ui.last = news;
      });
      if (news) go("done");
    },

    /** A sign of you: the clock runs on a screen where you study, and stops on any other. */
    notice() {
      const run = begun();
      if (!studying()) return run?.runningSince ? record(() => leave(run, time())) : undefined;
      if (!run?.runningSince || time() - run.lastActive > NOTICE_EVERY) record(() => wake(begin(), time()));
    },
    pause: () => begun() && update(() => stopClock(begun(), time())),
    /** Every second: saves the time, stops the clock when you're gone and stamps once it's earned. */
    everySecond() {
      const run = begun();
      if (!run?.runningSince) return;
      const t = time();
      rest(run, t);
      if (!run.runningSince) return record(() => {});
      if (run.session === null && isEarned(run, t)) return change();
      if (t - (run.lastTick ?? 0) < SAVE_CLOCK_EVERY) return;
      record(() => {
        run.lastTick = t;
        stampRun(state, run, t);
      });
    },
    /** Follows your reviews in Anki, whether you opened it from here or not. */
    async poll() {
      const { status } = ui.anki;
      polls++;
      if (polling || status === "denied" || status === "checking" || (status === "offline" && polls % RETRY_EVERY)) return;
      polling = true;
      await anki.refresh();
      polling = false;
      const { reviewed } = ui.anki;
      if (ui.anki.status !== "ok" || reviewed === seen) return;
      const before = seen;
      seen = reviewed;
      if (!reviewed) return;
      const open = activeItem(begun() ?? { items: [] });
      change((run) => before !== null && reviewed > before && ui.view !== "session" && wake(run, time()));
      if (open !== activeItem(state.today)) anki.countKnown();
    },
  };
  return today;
}
