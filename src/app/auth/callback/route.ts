import type { NextRequest } from "next/server";
import { leaveAuth, leaveSignedIn } from "@/lib/auth-return";
import { supabaseConfig } from "@/lib/env";
import { serverClient } from "@/lib/supabase/server";
export async function GET(request: NextRequest) {
  if (!supabaseConfig())
    return leaveAuth(request, "/ingresar?error=configuracion");
  if (request.nextUrl.searchParams.has("error"))
    return leaveAuth(request, "/ingresar?error=google");
  const code = request.nextUrl.searchParams.get("code");
  if (code) {
    const c = await serverClient();
    const { error } = await c.auth.exchangeCodeForSession(code);
    if (!error) return leaveSignedIn(request);
  }
  return leaveAuth(request, "/ingresar?error=enlace");
}
