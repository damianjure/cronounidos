// Arguments for `playwright test`: the config plus whatever the caller passed
// (spec files, -g, --project...), so a single spec can be run alone.
export function playwrightArgs(config, extra = []) {
  return ["playwright", "test", "--config", config, ...extra];
}
