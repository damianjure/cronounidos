// After a logout the service worker deletes the offline shell. Any later page
// load asks it to put the shell back, so the next account's reader opens
// without network. Skipped on the logout page itself, which must leave nothing.
export async function ensureOfflineShell(
  path: string,
  nav: Pick<Navigator, "serviceWorker"> = navigator,
) {
  if (path === "/salida" || !nav.serviceWorker) return;
  const registration = await nav.serviceWorker.ready;
  registration.active?.postMessage("ENSURE_SHELL");
}
