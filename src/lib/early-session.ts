import "server-only";
import { cache } from "react";
import { headers } from "next/headers";
import {
  SESSION_HEADER,
  SESSION_UNCHECKED,
  unverifiedSubject,
} from "./session-expired";
import { supabaseConfig } from "./env";
import { serverClient } from "./supabase/server";

/** What the proxy found out about the session, or null when it did not say. */
export async function proxySession() {
  try {
    const value = (await headers()).get(SESSION_HEADER);
    return value === "valid" || value === "none" || value === SESSION_UNCHECKED
      ? value
      : null;
  } catch {
    return null; // Sin pedido del que leer cabeceras.
  }
}

/**
 * The session of a request the proxy let through unchecked, so its reads can
 * start while Auth is still answering. NOT an access check: whoever uses it
 * must wait for `requireAccess()` before showing anything it read. The database
 * verifies the token on every read by itself. Null on every other request.
 */
export const earlySession = cache(async function earlySession() {
  if (!supabaseConfig() || (await proxySession()) !== SESSION_UNCHECKED)
    return null;
  const client = await serverClient();
  const { data } = await client.auth.getSession();
  const token = data.session?.access_token;
  const userId = unverifiedSubject(token);
  return token && userId ? { client, token, userId } : null;
});
