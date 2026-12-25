// Going from screen to screen.

/**
 * Every screen, and whether being on it counts as studying.
 * over: when there's nothing left on it to go back to.
 */
export const SCREENS = {
  home: { study: false },
  guide: { study: true },
  speak: { study: true },
  check: { study: true, over: ({ state }) => !state.today?.check },
  session: { study: false, over: ({ state }) => !state.current }, // has a clock of its own
  tests: { study: false }, // the list; a test itself is "check"
  missed: { study: true, over: ({ state, ui }) => !state.missed[ui.missed]?.questions }, // what went wrong in one of them
  words: { study: false },
  roadmap: { study: false },
  settings: { study: false },
  done: { study: false, over: () => true },
};

const stillThere = (store, views) => views.filter((view) => !SCREENS[view].over?.(store));

/** The screen the back arrow leads to: where you came from, or else the main page. */
export const backFrom = (store) => stillThere(store, store.ui.trail).at(-1) ?? "home";

/** The screens behind you after going from ui.view to `view`. One you return to isn't behind you anymore, so it never goes in circles. */
function trailTo(store, view) {
  const { trail, view: from } = store.ui;
  if (view === "home") return [];
  const trodden = from === view ? trail : [...trail, from];
  const at = trodden.indexOf(view);
  return stillThere(store, at < 0 ? trodden : trodden.slice(0, at));
}

/**
 * screens: { id: { enter, leave } }, what has to happen around showing one. enter is told if you came back to it.
 * arrived: called on every new screen, before its enter.
 */
export function createNavigation(store, screens, arrived = () => {}) {
  const { ui, update } = store;

  function show(view, isBack) {
    if (ui.view !== view) screens[ui.view]?.leave?.();
    update(() => {
      ui.trail = trailTo(store, view);
      ui.view = view;
      ui.scroll = isBack ? "back" : "top";
    });
    arrived();
    screens[view]?.enter?.({ isBack });
  }

  return {
    go: (view) => show(view, false),
    back: () => show(backFrom(store), true),
  };
}
