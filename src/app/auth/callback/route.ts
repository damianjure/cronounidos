import { appRedirectUrl } from "@/lib/app-path";
import { supabaseConfig } from "@/lib/env";
import { NextResponse, type NextRequest } from "next/server";
import { serverClient } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  const destination = (path: string) =>
    appRedirectUrl(path, process.env.APP_URL, request.url);
  if (!supabaseConfig())
    return NextResponse.redirect(destination("/ingresar?error=configuracion"));
  if (request.nextUrl.searchParams.has("error"))
    return NextResponse.redirect(destination("/ingresar?error=google"));
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const c = await serverClient();
    const { error } = await c.auth.exchangeCodeForSession(code);
    if (!error) return NextResponse.redirect(destination("/inicio"));
  }
  return NextResponse.redirect(destination("/ingresar?error=enlace"));
}
