// Token values that JavaScript needs literally (browser chrome, PWA manifest,
// canvas). They mirror src/app/tokens.css, the source of truth;
// tests/design-tokens.test.ts fails if the two drift apart.
export const designTokens = {
  /** --bg, light and dark: page background and installed-app splash. */
  background: { light: "#f6f1e7", dark: "#1a1816" },
  /** --browser-chrome: browser toolbar before the theme is known. */
  browserChrome: "#1b2a52",
  /** --paper: exported images always read as paper. */
  paper: "#fff",
} as const;
