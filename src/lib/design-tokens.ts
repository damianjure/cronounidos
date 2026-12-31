// Generado por npm run design:sync desde src/app/tokens.css.
export const designTokens = {
  background: { light: "#e7e7ea", dark: "#121215" },
  browserChrome: "#e7e7ea",
  paper: "#fff",
  emphasis: { bg: "#1b1b1f", fg: "#ffffff" },
  brandNextOnInk: "#b59bff",
} as const;

/** Phone browser bar: the color of the screen shown, not of the saved theme. */
export const browserBarColor = (theme: string, forcedDark: boolean) =>
  designTokens.background[forcedDark || theme === "dark" ? "dark" : "light"];
