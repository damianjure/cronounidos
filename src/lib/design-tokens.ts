// Generado por npm run design:sync desde src/app/tokens.css.
export const designTokens = {
  background: { light: "#ebeef2", dark: "#1c1b20" },
  browserChrome: "#ebeef2",
  paper: "#fff",
  emphasis: { bg: "#4a2b3f", fg: "#fbf4f7" },
} as const;

/** Phone browser bar: the color of the screen shown, not of the saved theme. */
export const browserBarColor = (theme: string, forcedDark: boolean) =>
  designTokens.background[forcedDark || theme === "dark" ? "dark" : "light"];
