import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { appBasePath } from "@/lib/app-path";
import { supabaseConfig } from "@/lib/env";
export async function serverClient() {
  const config = supabaseConfig();
  if (!config) throw new Error("Supabase no está configurado.");
  const jar = await cookies();
  return createServerClient(config.url, config.key, {
    cookieOptions: { path: appBasePath() || "/" },
    cookies: {
      getAll: () => jar.getAll(),
      setAll: (values) => {
        try {
          values.forEach(({ name, value, options }) =>
            jar.set(name, value, options),
          );
        } catch {
          /* Server Components cannot write; proxy refreshes cookies. */
        }
      },
    },
  });
}
