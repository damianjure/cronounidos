import { appBasePath } from "@/lib/app-path";
import { clearAllBackups } from "@/lib/editor/backup-storage";

// A readable consistency marker, NOT an auth credential. Only the approved
// snapshot endpoint issues it. Never use it to authorize a server request.
export function offlineIdentityCookie(snapshot?: {
  userId: string;
  syncedAt: string;
}) {
  return {
    name: `crono-offline-identity-${appBasePath() ? "crono" : "root"}`,
    value: snapshot ? snapshotIdentity(snapshot) : "",
    path: appBasePath() || "/",
    httpOnly: false,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    maxAge: snapshot ? 7 * 24 * 60 * 60 : 0,
  };
}
export function snapshotIdentity(snapshot: {
  userId: string;
  syncedAt: string;
}) {
  return `${snapshot.userId}:${snapshot.syncedAt}`;
}
export function readOfflineIdentity(cookie: string): string | null {
  return readCookie(cookie, offlineIdentityCookie().name);
}
export function readOfflineAuthEpoch(cookie: string): string | null {
  return readCookie(cookie, `${offlineIdentityCookie().name}-auth-epoch`);
}
export function revokedOfflineCookies() {
  const cleared = offlineIdentityCookie();
  return [
    cleared,
    {
      ...cleared,
      name: `${cleared.name}-auth-epoch`,
      value: crypto.randomUUID(),
      maxAge: 7 * 24 * 60 * 60,
    },
  ];
}
export function offlineGrantIdentity(
  snapshot: { userId: string; syncedAt: string },
  cookie: string,
) {
  return `${snapshotIdentity(snapshot)}|${readOfflineAuthEpoch(cookie) ?? ""}`;
}
function readCookie(cookie: string, name: string): string | null {
  const matches = cookie
    .split(";")
    .map((v) => v.trim())
    .filter((v) => v.startsWith(`${name}=`));
  if (matches.length !== 1) return null;
  try {
    return decodeURIComponent(matches[0].slice(name.length + 1)) || null;
  } catch {
    return null;
  }
}
export function offlineGrantKey() {
  return `${offlineIdentityCookie().name}-grant`;
}
export function offlineEpochKey() {
  return `${offlineIdentityCookie().name}-epoch`;
}
// The epoch invalidates responses already in flight when logout starts.
// Storage denied => no offline grant, never a fallback to unbound data.
// Every local copy of unsaved editor changes goes too: none outlives the session.
export function revokeOfflineIdentity() {
  try {
    document.cookie = `${offlineIdentityCookie().name}=; Path=${offlineIdentityCookie().path}; Max-Age=0; SameSite=Strict`;
  } finally {
    try {
      localStorage.setItem(offlineEpochKey(), crypto.randomUUID());
    } finally {
      try {
        localStorage.removeItem(offlineGrantKey());
      } finally {
        try {
          clearAllBackups(localStorage);
        } finally {
          window.dispatchEvent(new Event("crono-offline-revoked"));
        }
      }
    }
  }
}
