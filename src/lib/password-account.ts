// What kind of sign-in an account has, to decide between «change» (there is a
// current password to confirm) and «add» (a Google-only account).
type AccountLike = {
  app_metadata?: { providers?: unknown } | null;
  identities?: { provider?: string }[] | null;
  last_sign_in_at?: string | null;
};

export function hasPassword(user: AccountLike) {
  const providers = user.app_metadata?.providers;
  if (Array.isArray(providers) && providers.includes("email")) return true;
  return !!user.identities?.some((i) => i.provider === "email");
}

// Adding a first password to a Google account needs a recent Google sign-in,
// because there is no current password to prove it is really the owner.
export const RECENT_SIGN_IN_MINUTES = 10;
export function signedInRecently(user: AccountLike, now = Date.now()) {
  const at = user.last_sign_in_at ? Date.parse(user.last_sign_in_at) : NaN;
  return Number.isFinite(at) && now - at <= RECENT_SIGN_IN_MINUTES * 60_000;
}
