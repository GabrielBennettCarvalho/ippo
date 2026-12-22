// Light or dark. index.html applies the same rule before the first paint; change them together.
const dark = matchMedia("(prefers-color-scheme: dark)");

export const themeOf = ({ theme }) => (theme === "system" ? (dark.matches ? "dark" : "light") : theme);
export const applyTheme = (settings) => (document.documentElement.dataset.theme = themeOf(settings));
export const onSystemTheme = (callback) => dark.addEventListener("change", callback);
