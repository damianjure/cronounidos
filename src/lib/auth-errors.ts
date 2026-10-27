// A Supabase Auth failure that says nothing about the session itself: the
// server could not be reached (supabase-js reports network errors as
// AuthRetryableFetchError with status 0), answered 5xx or rate-limited us (429). Treating these as
// "signed out" would send a volunteer to the login form and wipe the offline
// copy over a blip.
export function authUnavailable(
  error: { name?: string; status?: number } | null | undefined,
) {
  if (!error) return false;
  return (
    error.name === "AuthRetryableFetchError" ||
    error.status === 0 ||
    error.status === 429 ||
    (error.status !== undefined && error.status >= 500)
  );
}
