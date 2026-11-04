import { revokedOfflineCookies } from "@/lib/offline/identity";
import { appRedirectUrl } from "@/lib/app-path";
import { supabaseConfig } from "@/lib/env";
import { parseConfirmLink } from "@/lib/confirm-link";
import { NextResponse, type NextRequest } from "next/server";

// The email links land here. A GET never verifies anything: mail scanners and
// previewers open links before the person does, and the link is single use.
// It only checks the shape and hands over to a page with a button; the button's
// action (confirmLink) is what verifies.
export async function GET(request: NextRequest) {
  const redirect = (url: URL) => {
    const response = NextResponse.redirect(url);
    revokedOfflineCookies().forEach((cookie) => response.cookies.set(cookie));
    return response;
  };
  const destination = (path: string) =>
    appRedirectUrl(path, process.env.APP_URL, request.url);
  if (!supabaseConfig())
    return redirect(destination("/ingresar?error=configuracion"));
  const link = parseConfirmLink(
    request.nextUrl.searchParams.get("token_hash"),
    request.nextUrl.searchParams.get("type"),
  );
  if (!link) return redirect(destination("/ingresar?error=enlace"));
  const next = new URLSearchParams({
    token_hash: link.tokenHash,
    type: link.type,
  });
  const response = NextResponse.redirect(
    destination(`/confirmar-enlace?${next}`),
  );
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
