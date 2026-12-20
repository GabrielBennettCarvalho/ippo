// The computer's clipboard. The browser may ask before letting a page read it.
export const copy = (text) => navigator.clipboard.writeText(text);
export const paste = () => navigator.clipboard.readText();
