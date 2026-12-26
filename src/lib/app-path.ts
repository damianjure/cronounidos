// Build-time public setting. Next Link/router/redirect already prefix internal
// routes; use appPath only for native URLs (metadata, forms, SW, HTTP redirects).
export function appBasePath() {
  return process.env.NEXT_PUBLIC_BASE_PATH === "/crono" ? "/crono" : "";
}
export function appPath(path: string) {
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\"))
    throw new Error("Expected an application-relative path");
  return `${appBasePath()}${path}`;
}
/** The app's own route of a native URL's path: Next's router adds the base again. */
export function routePath(pathname: string) {
  const base = appBasePath();
  if (!base || (pathname !== base && !pathname.startsWith(`${base}/`)))
    return pathname;
  return pathname.slice(base.length) || "/";
}
export function appBaseUrl(value: string | undefined, path = appBasePath()) {
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      url.username ||
      url.password ||
      url.search ||
      url.hash ||
      ![path || "/", `${path}/`].includes(url.pathname) ||
      (url.protocol !== "https:" &&
        !(
          url.protocol === "http:" &&
          ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)
        ))
    )
      return null;
    return `${url.origin}${path}`;
  } catch {
    return null;
  }
}
export function appRedirectUrl(
  path: string,
  configured: string | undefined,
  requestUrl: string,
) {
  const base = appBaseUrl(configured);
  return new URL(appPath(path), base ?? new URL(requestUrl).origin);
}
export function ownsAppCache(name: string) {
  const scope = appBasePath() ? "crono" : "root";
  return (
    name.startsWith(`chrono-public-shell:${scope}:`) ||
    (!appBasePath() && /^chrono-public-shell-v[12]$/.test(name))
  );
}
