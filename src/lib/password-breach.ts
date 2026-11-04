import "server-only";
import { createHash } from "node:crypto";

// Pwned Passwords range API (free, no key). Only the first 5 characters of the
// SHA-1 of the password leave the server (k-anonymity); the password, the
// email and the full hash never do. Returns how many times it appears in known
// leaks, or null when the check could not be made: a convenience must never
// block a sign-up, so the caller lets the password through (and says so in the
// log) instead of failing.
export async function pwnedCount(
  password: string,
  fetcher: typeof fetch = fetch,
): Promise<number | null> {
  const hash = createHash("sha1")
    .update(password, "utf8")
    .digest("hex")
    .toUpperCase();
  const prefix = hash.slice(0, 5);
  const suffix = hash.slice(5);
  try {
    const res = await fetcher(
      `https://api.pwnedpasswords.com/range/${prefix}`,
      {
        // Padded responses hide how many real matches the prefix has.
        headers: { "Add-Padding": "true" },
        cache: "no-store",
        redirect: "error",
        signal: AbortSignal.timeout(2000),
      },
    );
    if (!res.ok) return null;
    for (const line of (await res.text()).split("\n")) {
      const [candidate, count] = line.trim().split(":");
      if (candidate === suffix) return Number(count) || 0;
    }
    return 0;
  } catch {
    return null;
  }
}
