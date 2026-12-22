// Going through a study session.
import { LESSONS } from "../../data/guide/index.js";
import { setAside } from "../domain/check.js";
import { SAVE_CLOCK_EVERY, activeStep, deservesStamp, extraCards, newSession, stampSession, startClock, stopClock } from "../domain/session.js";
import { ankiToday } from "./today.js";

export function createSession({ state, ui, now, date, update, record }, { anki, grammar, speaking, today, go }) {
  // What each kind of step does when it begins and when it's finished.
  // result: what to remember of it once it's done.
  // byHand: only you know it's done, so finishing it here also ticks it off today's list.
  const steps = {
    anki: {
      enter: () => anki.refresh(),
      leave: () => anki.countKnown(),
      result() {
        const cards = ankiToday(ui)?.reviewed;
        return cards ? { cards, extra: extraCards(state, state.current, cards) } : {};
      },
    },
    grammar: { enter: () => grammar.start(), leave: () => grammar.stop() },
    kana: { byHand: true },
    speak: { enter: () => ui.speaking || speaking.start(), byHand: true },
  };

  const step = () => activeStep(state.current);
  const time = () => now().getTime();
  const enterStep = () => steps[step()?.id]?.enter?.();
  const runClock = () => update(() => startClock(step(), time()));
  const drop = () =>
    update(() => {
      setAside(state, state.current?.check);
      state.current = null;
    });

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
      today.pause(); // the session has its own clock
      drop();
      update(() => {
        state.current = newSession(length, date(), state.settings.kanaMode);
        ui.speaking = null;
      });
      go("session");
    },
    finishStep(status) {
      const done = step();
      if (!done) return;
      update(() => {
        stopClock(done, time());
        done.status = status;
        if (status === "done") Object.assign(done, steps[done.id]?.result?.());
        startClock(step(), time());
      });
      steps[done.id]?.leave?.();
      if (status === "done" && steps[done.id]?.byHand) today.did(done.id);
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
      if (state.current && !step()) finish(); // all that was left is a kind of step that no longer exists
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
  };
}
