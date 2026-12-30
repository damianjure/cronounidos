import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { appBasePath, appBaseUrl } from "@/lib/app-path";
import { googleAuthEnabled } from "@/lib/google-auth";
import { errorFields, logEvent } from "@/lib/log";

/**
 * Google sign-in that comes back to the app itself. Google's screen names the
 * site it returns to: through Supabase that is the technical project address,
 * this way it is the app's own domain. Supabase still opens the session, from
 * the identity Google signs. Without the client's id and secret the sign-in
 * goes through Supabase, as before.
 */

/** Short cookie of one trip to Google: `state.nonce.verifier`. */
export const GOOGLE_TRIP_COOKIE = "crono-google";
/** Shared by everything the trip to Google leaves in the browser. */
export const tripCookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  maxAge: 600,
  path: appBasePath() || "/",
});

function directClient() {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  const origin = appBaseUrl(process.env.APP_URL);
  if (!googleAuthEnabled() || !id || !secret || !origin) return null;
  return { id, secret, returnUrl: `${origin}/auth/google` };
}

const token = () => randomBytes(32).toString("base64url");
const sha256 = (value: string) => createHash("sha256").update(value);

/** Where to send the person and what to remember, or null without a client. */
export function startGoogleTrip() {
  const client = directClient();
  if (!client) return null;
  const state = token();
  const nonce = token();
  const verifier = token();
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: client.id,
    redirect_uri: client.returnUrl,
    response_type: "code",
    scope: "openid email profile",
    state,
    // Supabase compares this hash with the nonce it gets when we come back.
    nonce: sha256(nonce).digest("hex"),
    code_challenge: sha256(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  }).toString();
  return { url: url.href, cookie: [state, nonce, verifier].join(".") };
}

type Stage = "google_return" | "google_exchange" | "supabase_session";
/** Provider codes are lowercase words; anything else is not copied. */
const providerCode = (value: unknown) =>
  value === undefined || value === null
    ? undefined
    : typeof value === "string" && /^[a-z][a-z_]{0,59}$/.test(value)
      ? value
      : "other";

/**
 * Leaves on the server why a trip failed: the stage, the HTTP status and the
 * provider's code. Never its message, which can name the person or the client.
 */
function tripFailed(
  stage: Stage,
  fields: { status?: number; code?: unknown; name?: string },
) {
  const code = providerCode(fields.code);
  // Google sends the person back with this code when they say no.
  const cancelled = stage === "google_return" && code === "access_denied";
  logEvent(
    cancelled ? "info" : "warn",
    cancelled ? "google_signin_cancelled" : "google_signin_failed",
    { stage, ...fields, code },
  );
  return null;
}

/** Supabase refused the identity, or could not be reached. */
export function sessionFailed(error: unknown) {
  const { status, code, message, name } = (error ?? {}) as {
    status?: number;
    code?: string;
    message?: string;
    name?: string;
  };
  // Auth sends these two, both ours to fix, as a sentence without a code.
  const known = /^unacceptable audience/i.test(message ?? "")
    ? "unacceptable_audience"
    : /\bnonces?\b/i.test(message ?? "")
      ? "nonce_mismatch"
      : undefined;
  tripFailed("supabase_session", { status, code: code ?? known, name });
}

/** The identity Google signed for the trip this browser started, or null. */
export async function finishGoogleTrip(
  query: URLSearchParams,
  cookie: string | undefined,
) {
  const client = directClient();
  const [state, nonce, verifier] = (cookie ?? "").split(".");
  const code = query.get("code");
  const back = (reason: string) =>
    tripFailed("google_return", { code: reason });
  if (!client) return back("not_configured");
  if (!state || !nonce || !verifier) return back("missing_trip");
  if (query.get("state") !== state) return back("state_mismatch");
  if (query.has("error")) return back(query.get("error") ?? "");
  if (!code) return back("missing_code");
  try {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        code_verifier: verifier,
        client_id: client.id,
        client_secret: client.secret,
        redirect_uri: client.returnUrl,
      }),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    const { status } = response;
    if (!response.ok) {
      const refusal = await response.json().catch(() => null);
      return tripFailed("google_exchange", { status, code: refusal?.error });
    }
    const { id_token, access_token } = (await response.json()) as Record<
      string,
      unknown
    >;
    if (typeof id_token !== "string" || typeof access_token !== "string")
      return tripFailed("google_exchange", { status, code: "missing_token" });
    return { token: id_token, access_token, nonce };
  } catch (error) {
    return tripFailed("google_exchange", errorFields(error));
  }
}
