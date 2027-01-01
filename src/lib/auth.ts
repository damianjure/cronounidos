import "server-only";
import type { User } from "@supabase/supabase-js";
import { cache } from "react";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import {
  EXPIRED_HEADER,
  PATH_HEADER,
  checkFirst,
  signInUrl,
} from "./session-expired";
import { earlySession, proxySession } from "./early-session";
import { profileCompletion } from "./profile";
import { authUnavailable } from "./auth-errors";
import { supabaseConfig } from "./env";
import { serverClient } from "./supabase/server";
import { permissionRpc } from "@/lib/permission-rpc";
/**
 * What the person's own membership says when they are not approved yet.
 * «rejected»: Admin refused the account and it never had access.
 */
export type OwnMembership = "none" | "pending" | "suspended" | "rejected";

// One read of the person's own rows (RLS read_memberships allows user_id =
// auth.uid()). Doubt of any kind answers "none", the behavior before this
// existed: it never turns anyone into approved, only changes what the
// not-approved screen says.
export async function ownMembership(
  client: Awaited<ReturnType<typeof serverClient>>,
  userId: string,
): Promise<OwnMembership> {
  try {
    const { data, error } = await client
      .from("memberships")
      .select("status,rejected_at")
      .eq("user_id", userId)
      .order("org_id");
    if (error || !Array.isArray(data)) return "none";
    const statuses = data.map((row) => row.status);
    // Refused (`rejected_at`) is not suspended; a real suspension wins.
    if (data.some((row) => row.status === "suspended" && !row.rejected_at))
      return "suspended";
    if (statuses.includes("suspended")) return "rejected";
    if (statuses.includes("pending")) return "pending";
  } catch {
    // Not worth blocking the page over.
  }
  return "none";
}

/** Lo que la app usa de la persona que navega. */
export type SessionUser = Pick<
  User,
  "id" | "email" | "app_metadata" | "user_metadata"
>;

// El proxy ya consultó a Auth en este mismo pedido (getUser). Si dijo que la
// sesión vale, alcanza con verificar la firma del token, que con las claves
// asimétricas del proyecto no sale a la red: un viaje a Supabase menos en cada
// página. Si dijo que no hay sesión, no la hay aunque el token esté firmado.
// Sin su dato (ruta fuera del proxy, Auth caída), la consulta completa de antes.
async function sessionUser(
  client: Awaited<ReturnType<typeof serverClient>>,
): Promise<{
  user: SessionUser | null;
  error: { name?: string; status?: number } | null;
}> {
  const verdict = await proxySession();
  if (verdict === "none") return { user: null, error: null };
  if (verdict === "valid") {
    const { data, error } = await client.auth.getClaims();
    const claims = data?.claims;
    if (error || !claims?.sub) return { user: null, error };
    return {
      user: {
        id: claims.sub,
        email: claims.email,
        app_metadata: claims.app_metadata ?? {},
        user_metadata: claims.user_metadata ?? {},
      },
      error: null,
    };
  }
  return askAuth(client);
}

/** The full check: Auth says whether the session is still good. */
async function askAuth(
  client: Awaited<ReturnType<typeof serverClient>>,
  token?: string,
) {
  const { data, error } = await client.auth.getUser(token);
  return { user: data.user as SessionUser | null, error };
}

/** The person's own membership and profile: what decides whether they enter. */
function accessRows(
  client: Awaited<ReturnType<typeof serverClient>>,
  userId: string,
) {
  return Promise.all([
    client
      .from("memberships")
      // area_roles also links memberships and organizations, so PostgREST
      // needs the FK named or it rejects the embed as ambiguous (PGRST201).
      .select("org_id,status,organizations!memberships_org_id_fkey(name)")
      .eq("user_id", userId)
      .eq("status", "approved")
      // Keep in sync with primaryMembership (nav-context.ts): lowest org id wins.
      .order("org_id"),
    client
      .from("profiles")
      .select("approved_at,profile_completed_at")
      .eq("user_id", userId)
      .maybeSingle(),
  ]);
}

class SessionUnverified extends Error {
  constructor() {
    super("No se pudo verificar la sesión.");
  }
}

export const accessContext = cache(async function accessContext() {
  if (!supabaseConfig()) return { state: "unconfigured" as const };
  // Inicio: Auth is asked here, at the same time as the two reads. Nothing they
  // bring is used before Auth confirms the session, and only for that account.
  const early = await earlySession();
  const client = early?.client ?? (await serverClient());
  const started = early ? accessRows(client, early.userId) : null;
  started?.catch(() => null); // awaited below, only if the session is good
  const { user, error } = early
    ? await askAuth(client, early.token)
    : await sessionUser(client);
  if (authUnavailable(error)) throw new SessionUnverified();
  // «Expired» as the proxy says it on the other screens: Auth refused the
  // session, unless it was closed elsewhere (its cookie is just cleared).
  if (!user)
    return early && error?.name !== "AuthSessionMissingError"
      ? { state: "anonymous" as const, expired: true }
      : { state: "anonymous" as const };
  const [membership, profileResult] = await (started &&
  user.id === early?.userId
    ? started
    : accessRows(client, user.id));
  if (membership.error)
    throw new Error("No se pudo consultar tu acceso. Reintentá en un rato.");
  const org = membership.data?.[0];
  const { data: profile, error: profileError } = profileResult;
  if (profileError) throw new Error("No se pudo consultar el perfil.");
  if (!org || !profile?.approved_at)
    // state stays "pending" for a suspended account too: ~20 callers compare
    // it, and requireAccess sends all of them to /pendiente. Only that page
    // reads `membership`, to tell «suspended» and «already asked» apart.
    return {
      state: "pending" as const,
      user,
      membership: await ownMembership(client, user.id),
    };
  return {
    state: "approved" as const,
    user,
    orgId: org.org_id as string,
    client,
    // null = cannot tell (old row or read failure): never block on that.
    profileComplete: profileCompletion(profile),
  };
});
/** Pages that must stay reachable before the profile has its data. */
const PROFILE_EXEMPT = /(?:^|\/)(completar-perfil|salida)$/;
function exemptFromProfile(path: string) {
  return PROFILE_EXEMPT.test(path.split(/[?#]/, 1)[0]);
}
export async function requireAccess() {
  const access = await accessContext().catch(async (error: unknown) => {
    // Auth did not answer while Inicio was being read: ask again through the
    // proxy, which answers what it answers on every other screen.
    if (error instanceof SessionUnverified && (await earlySession()))
      redirect(checkFirst(await currentPath()));
    throw error;
  });
  if (access.state === "anonymous") {
    // Preserve the requested internal page, but only say a session expired when it did.
    let target = "/ingresar";
    try {
      const h = await headers();
      const expired = h.get(EXPIRED_HEADER) === "1" || "expired" in access;
      target = signInUrl(h.get(PATH_HEADER), expired);
    } catch {
      // No request to read headers from: the plain login.
    }
    redirect(target);
  }
  if (access.state === "pending") redirect("/pendiente");
  if (access.state === "approved") await enforceProfileGate(access);
  return access;
}
/**
 * P6: the name is asked before redeeming links, so a team link that lands on an
 * internal page finishes «Completá tus datos» first and comes back to it. Pages
 * that read `accessContext` themselves (they handle `pending` on their own) ask
 * for the gate here.
 */
export async function enforceProfileGate(access: {
  profileComplete?: boolean | null;
  client: Awaited<ReturnType<typeof serverClient>>;
  user: { id: string };
}) {
  if (access.profileComplete !== false) return;
  const path = await currentPath();
  // accessContext is cached per request: a save that redirects here renders in
  // the same request and would still see the old row. Re-read before sending
  // the person back, so saving never loops between the two pages.
  if (path && !exemptFromProfile(path) && !(await profileNowComplete(access)))
    redirect(`/completar-perfil?volver=${encodeURIComponent(path)}`);
}
async function profileNowComplete(access: {
  client: Awaited<ReturnType<typeof serverClient>>;
  user: { id: string };
}) {
  const { data, error } = await access.client
    .from("profiles")
    .select("profile_completed_at")
    .eq("user_id", access.user.id)
    .maybeSingle();
  // Unknown never blocks: this is a convenience, not an access control.
  return error ? true : profileCompletion(data) !== false;
}
async function currentPath() {
  try {
    return (await headers()).get(PATH_HEADER);
  } catch {
    return null;
  }
}
export async function requireAdmin(orgId: string) {
  const access = await accessContext();
  if (access.state !== "approved") throw new Error("Acceso no autorizado.");
  const { data, error } = await permissionRpc(access.client, "has_permission", {
    p_org: orgId,
    p_permission: "administer",
    p_team: null,
  });
  if (error || !data) throw new Error("Necesitás permiso de Admin.");
  return access.client;
}
