import { revokedOfflineCookies } from "@/lib/offline/identity";
import { appRedirectUrl } from "@/lib/app-path";
import { supabaseConfig } from "@/lib/env";
import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { serverClient } from "@/lib/supabase/server";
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
  const hash = request.nextUrl.searchParams.get("token_hash");
  const type = request.nextUrl.searchParams.get("type");
  const allowed = ["signup", "invite", "recovery", "email"];
  if (hash && type && allowed.includes(type)) {
    const c = await serverClient();
    const { error } = await c.auth.verifyOtp({
      token_hash: hash,
      type: type as EmailOtpType,
    });
    if (!error)
      return redirect(
        destination(
          type === "invite" || type === "recovery"
            ? "/actualizar-clave"
            : "/inicio",
        ),
      );
  }
  return redirect(destination("/ingresar?error=enlace"));
}
