// Token values that JavaScript needs literally (browser chrome, PWA manifest,
// canvas). They mirror src/app/tokens.css, the source of truth;
// tests/design-tokens.test.ts fails if the two drift apart.
export const designTokens = {
  /** --bg, light and dark: page background and installed-app splash. */
  background: { light: "#f2eee0", dark: "#272b30" },
  /** --browser-chrome: browser toolbar before the theme is known. */
  browserChrome: "#f2eee0",
  /** --paper: exported images always read as paper. */
  paper: "#fff",
} as const;
