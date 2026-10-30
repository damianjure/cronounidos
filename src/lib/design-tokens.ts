// Token values that JavaScript needs literally (browser chrome, PWA manifest,
// canvas). They mirror src/app/tokens.css, the source of truth;
// tests/design-tokens.test.ts fails if the two drift apart.
export const designTokens = {
  /** --bg, light and dark: page background and installed-app splash. */
  background: { light: "#f1f5f7", dark: "#101e29" },
  /** --browser-chrome: browser toolbar before the theme is known. */
  browserChrome: "#173c55",
  /** --paper: exported images always read as paper. */
  paper: "#fff",
} as const;
