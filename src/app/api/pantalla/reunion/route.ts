import { adminClient } from "@/lib/supabase/admin";
import {
  externalScreen,
  screenKey,
  screenPayload,
} from "@/lib/external-screen/model";
export const dynamic = "force-dynamic";
// Read-only view for ProDeck, which asks every few seconds without a session.
// The key travels only in the Authorization header; it is looked up by hash in
// the database and never echoed or logged here. Only GET exists: Next answers
// 405 to the methods that write.
const headers = { "cache-control": "no-store", "x-robots-tag": "noindex" };
const failed = (status: number, error: string, extra = {}) =>
  Response.json({ error }, { status, headers: { ...headers, ...extra } });
// Missing, unknown and revoked keys get exactly the same answer.
const unauthorized = () =>
  failed(401, "Clave inválida.", { "www-authenticate": "Bearer" });
export async function GET(request: Request) {
  const key = screenKey(request.headers.get("authorization"));
  if (!key) return unauthorized();
  let service: ReturnType<typeof adminClient>;
  try {
    service = adminClient();
  } catch {
    return failed(503, "La lectura no está disponible.");
  }
  const { data, error } = await service.rpc("external_screen", {
    p_token: key,
  });
  const read = externalScreen.safeParse(data);
  if (error || !read.success) return failed(500, "No se pudo leer la reunión.");
  if (!read.data.found) return unauthorized();
  return Response.json(screenPayload(read.data), { headers });
}
