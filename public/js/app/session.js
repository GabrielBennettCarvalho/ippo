// Going through a study session.
import { LESSONS } from "../../data/guide/index.js";
import { activeStep, dateKey, deservesStamp, newSession, stampSession, startClock, stopClock } from "../core/session.js";

const SAVE_CLOCK_EVERY = 10_000; // ms

export function createSession({ state, ui, now, update, record }, { anki, grammar, go }) {
  // What each kind of step does when it begins, when it's finished, and every few seconds in between.
  const steps = {
    anki: {
      enter: () => anki.refresh(),
      leave: () => anki.countKnown(),
      tick: () => ui.anki.status === "ok" && anki.refresh(),
    },
    grammar: { enter: () => grammar.start() },
    speak: { enter: () => ui.anki.words?.length || anki.loadWords() },
  };

  const step = () => activeStep(state.current);
  const time = () => now().getTime();
  const enterStep = () => steps[step()?.id]?.enter?.();
  const runClock = () => update(() => startClock(step(), time()));
  const drop = () => update(() => (state.current = null));

  function finish() {
    if (!deservesStamp(state.current)) {
      drop();
      return go("home");
    }
    update(() => (ui.last = stampSession(state, LESSONS)));
    go("done");
  }

  return {
    drop,
    start(length) {
      update(() => {
        state.current = newSession(length, dateKey(now()), state.settings.kanaMode);
        ui.anki.words = null;
      });
      go("session");
    },
    finishStep(status) {
      const done = step();
      if (!done) return;
      update(() => {
        stopClock(done, time());
        done.status = status;
        startClock(step(), time());
      });
      steps[done.id]?.leave?.();
      if (step()) enterStep();
      else finish();
    },
    togglePause: () => update(() => (step().runningSince ? stopClock : startClock)(step(), time())),

    /* The session screen: the clock pauses while you're elsewhere. */
    enter() {
      runClock();
      enterStep();
    },
    leave: () => update(() => stopClock(step(), time())),

    /** When ippo opens: connect to Anki, then carry on with a session left open. */
    async open() {
      if (ui.view === "session") runClock();
      await anki.refresh({ connect: true });
      if (ui.view === "session") enterStep();
    },
    /** Every second: notes the time now and then, so closing the tab doesn't lose it. */
    tick() {
      const since = step()?.runningSince;
      if (since && time() - Math.max(since, state.current.lastTick ?? 0) >= SAVE_CLOCK_EVERY) {
        record(() => (state.current.lastTick = time()));
      }
    },
    poll: () => ui.view === "session" && steps[step()?.id]?.tick?.(),
  };
}
