// VIVO-6: overlapping reads must not let an older answer overwrite a newer one.
// Each call to `start()` returns a check that is true only while no newer read began.
export function newestOnly() {
  let latest = 0;
  return {
    start() {
      const mine = ++latest;
      return () => mine === latest;
    },
  };
}
