// Going from screen to screen.

/** Every screen, and whether being on it counts as studying. */
export const SCREENS = {
  home: { study: false },
  guide: { study: true },
  speak: { study: true },
  check: { study: true },
  session: { study: false }, // has a clock of its own
  tests: { study: false }, // the list; a test itself is "check"
  words: { study: false },
  roadmap: { study: false },
  settings: { study: false },
  done: { study: false },
};

/**
 * screens: { id: { enter, leave } }, what has to happen around showing one.
 * arrived: called on every new screen, before its enter.
 */
export function createNavigation({ ui, update }, screens, arrived = () => {}) {
  return {
    go(view) {
      if (ui.view !== view) screens[ui.view]?.leave?.();
      update(() => {
        ui.view = view;
        ui.scroll = "top";
      });
      arrived();
      screens[view]?.enter?.();
    },
  };
}
