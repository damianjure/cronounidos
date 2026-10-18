export function googleAuthEnabled() {
  return process.env.GOOGLE_AUTH_ENABLED === "true";
}
export function oauthOrigin(value: string | undefined) {
  if (!value) return null;
  try {
    const u = new URL(value);
    if (u.username || u.password || u.search || u.hash) return null;
    if (
      u.protocol !== "https:" &&
      !(
        u.protocol === "http:" &&
        ["localhost", "127.0.0.1", "[::1]"].includes(u.hostname)
      )
    )
      return null;
    return u.origin;
  } catch {
    return null;
  }
}
export function googleAuthorizeUrl(value: string, projectUrl: string) {
  try {
    const u = new URL(value),
      base = new URL(projectUrl);
    return u.origin === base.origin &&
      u.pathname === "/auth/v1/authorize" &&
      u.searchParams.get("provider") === "google" &&
      !u.username &&
      !u.password &&
      !u.hash &&
      !!oauthOrigin(base.origin)
      ? u.href
      : null;
  } catch {
    return null;
  }
}
