import "server-only";
import { createHash, randomBytes } from "node:crypto";
import { appBasePath, appBaseUrl } from "@/lib/app-path";
import { googleAuthEnabled } from "@/lib/google-auth";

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

/** The identity Google signed for the trip this browser started, or null. */
export async function finishGoogleTrip(
  query: URLSearchParams,
  cookie: string | undefined,
) {
  const client = directClient();
  const [state, nonce, verifier] = (cookie ?? "").split(".");
  const code = query.get("code");
  if (!client || !state || !nonce || !verifier) return null;
  if (query.get("state") !== state || query.has("error") || !code) return null;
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
    if (!response.ok) return null;
    const { id_token, access_token } = (await response.json()) as Record<
      string,
      unknown
    >;
    if (typeof id_token !== "string" || typeof access_token !== "string")
      return null;
    return { token: id_token, access_token, nonce };
  } catch {
    return null;
  }
}
