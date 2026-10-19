import { appBaseUrl } from "@/lib/app-path";
export function googleAuthEnabled() {
  return process.env.GOOGLE_AUTH_ENABLED === "true";
}
// OAuth provider URLs remain origin-only; app callbacks preserve the base path.
export const oauthOrigin = (value: string | undefined) => appBaseUrl(value, "");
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
