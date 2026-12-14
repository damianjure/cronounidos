// Token values that JavaScript needs literally (browser chrome, PWA manifest,
// canvas). They mirror src/app/tokens.css, the source of truth;
// tests/design-tokens.test.ts fails if the two drift apart.
export const designTokens = {
  /** --bg, light and dark: page background and installed-app splash. */
  background: { light: "#ebeef2", dark: "#1c1b20" },
  /** --browser-chrome: browser toolbar before the theme is known. */
  browserChrome: "#ebeef2",
  /** --paper: exported images always read as paper. */
  paper: "#fff",
} as const;

/** Phone browser bar: the color of the screen shown, not of the saved theme. */
export const browserBarColor = (theme: string, forcedDark: boolean) =>
  designTokens.background[forcedDark || theme === "dark" ? "dark" : "light"];
