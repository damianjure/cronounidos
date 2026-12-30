import { NextResponse, type NextRequest } from "next/server";
import { appBasePath, appRedirectUrl } from "@/lib/app-path";
import { revokedOfflineCookies } from "@/lib/offline/identity";
import { RETURN_COOKIE, afterLoginPath } from "@/lib/session-expired";

/** Leaves an auth route for a page of the app; the offline copy starts over. */
export function leaveAuth(request: NextRequest, path: string) {
  const response = NextResponse.redirect(
    appRedirectUrl(path, process.env.APP_URL, request.url),
  );
  revokedOfflineCookies().forEach((cookie) => response.cookies.set(cookie));
  return response;
}

/** F1-19: back to where the person was when the session expired. */
export function leaveSignedIn(request: NextRequest) {
  const response = leaveAuth(
    request,
    afterLoginPath(request.cookies.get(RETURN_COOKIE)?.value),
  );
  response.cookies.delete({ name: RETURN_COOKIE, path: appBasePath() || "/" });
  return response;
}
