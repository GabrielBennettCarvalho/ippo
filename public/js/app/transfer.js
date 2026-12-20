// Carrying your progress to another browser or address, by way of the clipboard.

const isObject = (v) => v !== null && typeof v === "object" && !Array.isArray(v);

/** clipboard: io/clipboard.js */
export function createTransfer({ state, replace }, clipboard) {
  return {
    /** True once it's on the clipboard. */
    copy: () => clipboard.copy(JSON.stringify(state)).then(() => true, () => false),
    /** The progress on the clipboard, or null if there's none or the browser won't say. */
    async copied() {
      try {
        const saved = JSON.parse(await clipboard.paste());
        return isObject(saved) && isObject(saved.days) && isObject(saved.settings) ? saved : null;
      } catch {
        return null;
      }
    },
    replace,
  };
}
