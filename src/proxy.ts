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
  SESSION_HEADER,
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
  // Cookies Auth asks to set; applied once, to the one response built at the end.
  const authCookies: { name: string; value: string; options?: object }[] = [];
  // F1-19: the pages learn from here (never from the browser) that the session
  // expired. The return path always comes from the request URL.
  let expired = false;
  let revokeOffline = false;
  // Lo que se sabe de la sesión; null = no se pudo saber (la página pregunta).
  let session: "valid" | "none" | null = null;
  const c = supabaseConfig();
  if (c) {
    const supabase = createServerClient(c.url, c.key, {
      cookieOptions: { path: appBasePath() || "/" },
      cookies: {
        getAll: () => request.cookies.getAll(),
        setAll: (values) => {
          values.forEach(({ name, value }) => request.cookies.set(name, value));
          authCookies.push(...values);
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
    if (!authUnavailable(error)) session = user ? "valid" : "none";
    expired =
      !user &&
      !authUnavailable(error) &&
      hasAuthCookie(request.cookies.getAll());
    const marker = request.cookies.get(offlineIdentityCookie().name)?.value;
    revokeOffline = Boolean(
      marker && (!user || !marker.startsWith(`${user.id}:`)),
    );
  } else {
    revokeOffline = request.cookies.has(offlineIdentityCookie().name);
  }
  const headers = new Headers(request.headers);
  headers.delete(EXPIRED_HEADER);
  headers.delete(SESSION_HEADER);
  if (session) headers.set(SESSION_HEADER, session);
  headers.set(PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  if (expired) headers.set(EXPIRED_HEADER, "1");
  const response = NextResponse.next({ request: { headers } });
  authCookies.forEach(({ name, value, options }) =>
    response.cookies.set(name, value, options),
  );
  if (revokeOffline)
    revokedOfflineCookies().forEach((cookie) => response.cookies.set(cookie));
  response.headers.set("Cache-Control", "private, no-store, max-age=0");
  return response;
}
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|icons/|sw.js|manifest.webmanifest|offline.html|offline.css|offline-reader.js|favicon.ico|api/latido$).*)?",
  ],
};
