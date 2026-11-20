import {
  offlineIdentityCookie,
  revokedOfflineCookies,
} from "@/lib/offline/identity";
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { appBasePath, appPath } from "@/lib/app-path";
import { authUnavailable } from "@/lib/auth-errors";
import { supabaseConfig } from "@/lib/env";
import {
  EXPIRED_HEADER,
  PATH_HEADER,
  hasAuthCookie,
} from "@/lib/session-expired";
// Pages that work without a session: a 503 here would block the login itself.
const PUBLIC_PATHS = new Set([
  "/",
  "/ingresar",
  "/recuperar",
  "/registro",
  "/confirmar-enlace",
]);
export async function proxy(request: NextRequest) {
  if (appBasePath() && new URL(request.url).pathname === appBasePath()) {
    const canonical = new URL(appPath("/"), request.url);
    canonical.search = request.nextUrl.search;
    return NextResponse.redirect(canonical, 308);
  }
  let response = NextResponse.next({ request });
  // F1-19: the pages learn from here (never from the browser) that the session
  // expired and which path the person was on.
  let expired = false;
  const c = supabaseConfig();
  if (c) {
    const supabase = createServerClient(c.url, c.key, {
      cookieOptions: { path: appBasePath() || "/" },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (values) => {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          values.forEach(({ name, value, options }) =>
            response.cookies.set(name, value, options),
          );
        },
      },
    });
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();
    if (authUnavailable(error) && !PUBLIC_PATHS.has(request.nextUrl.pathname))
      return new NextResponse(
        "No se pudo verificar la sesión. Intentá nuevamente.",
        { status: 503, headers: { "Cache-Control": "private, no-store" } },
      );
    expired =
      !user &&
      !authUnavailable(error) &&
      hasAuthCookie(request.cookies.getAll());
    const marker = request.cookies.get(offlineIdentityCookie().name)?.value;
    if (marker && (!user || !marker.startsWith(`${user.id}:`)))
      revokedOfflineCookies().forEach((cookie) => response.cookies.set(cookie));
  } else if (request.cookies.has(offlineIdentityCookie().name)) {
    revokedOfflineCookies().forEach((cookie) => response.cookies.set(cookie));
  }
  const headers = new Headers(request.headers);
  headers.delete(EXPIRED_HEADER);
  headers.delete(PATH_HEADER);
  if (expired) {
    headers.set(EXPIRED_HEADER, "1");
    headers.set(PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  }
  const final = NextResponse.next({ request: { headers } });
  response.cookies.getAll().forEach((cookie) => final.cookies.set(cookie));
  final.headers.set("Cache-Control", "private, no-store, max-age=0");
  return final;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|icons/|sw.js|manifest.webmanifest|offline.html|offline.css|offline-reader.js|favicon.ico|api/latido$).*)?",
  ],
};
