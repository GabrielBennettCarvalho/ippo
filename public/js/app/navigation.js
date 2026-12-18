// Going from screen to screen.

/** screens: { id: { enter, leave } }, what has to happen around showing one. */
export function createNavigation({ ui, update }, screens) {
  return {
    go(view) {
      if (ui.view !== view) screens[ui.view]?.leave?.();
      update(() => {
        ui.view = view;
        ui.scroll = "top";
      });
      screens[view]?.enter?.();
    },
  };
}
