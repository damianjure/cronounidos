"use client";
import { createBrowserClient } from "@supabase/ssr";
import { appBasePath } from "@/lib/app-path";
import { supabaseConfig } from "@/lib/env";
export function browserClient() {
  const config = supabaseConfig();
  if (!config) throw new Error("Supabase no está configurado.");
  return createBrowserClient(config.url, config.key, {
    cookieOptions: { path: appBasePath() || "/" },
  });
}
