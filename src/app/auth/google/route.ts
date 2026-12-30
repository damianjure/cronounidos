import type { NextRequest } from "next/server";
import { appBasePath } from "@/lib/app-path";
import { leaveAuth, leaveSignedIn } from "@/lib/auth-return";
import { supabaseConfig } from "@/lib/env";
import {
  GOOGLE_TRIP_COOKIE,
  finishGoogleTrip,
  sessionFailed,
} from "@/lib/google-oauth";
import { serverClient } from "@/lib/supabase/server";

async function signedIn(request: NextRequest) {
  const identity = await finishGoogleTrip(
    request.nextUrl.searchParams,
    request.cookies.get(GOOGLE_TRIP_COOKIE)?.value,
  );
  if (!identity) return false;
  try {
    const client = await serverClient();
    const { error } = await client.auth.signInWithIdToken({
      provider: "google",
      ...identity,
    });
    if (error) sessionFailed(error);
    return !error;
  } catch (error) {
    sessionFailed(error);
    return false;
  }
}

/** Google comes back here when the app has its own client (google-oauth.ts). */
export async function GET(request: NextRequest) {
  const response = !supabaseConfig()
    ? leaveAuth(request, "/ingresar?error=configuracion")
    : (await signedIn(request))
      ? leaveSignedIn(request)
      : leaveAuth(request, "/ingresar?error=google");
  // One trip, one use: whatever happened, it cannot be replayed.
  response.cookies.delete({
    name: GOOGLE_TRIP_COOKIE,
    path: appBasePath() || "/",
  });
  return response;
}
