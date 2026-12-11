import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appBasePath } from "@/lib/app-path";
import { LINK_CONSENT_COOKIE, LINK_COOKIE } from "@/lib/invitations";
import { accessContext } from "@/lib/auth";
import { serverClient } from "@/lib/supabase/server";

export const linkCookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: appBasePath() || "/",
});

async function acceptLinkOffer(
  client: Awaited<ReturnType<typeof serverClient>>,
  teamId: string,
) {
  try {
    const { data } = await client
      .from("invitation_team_offers")
      .select("id")
      .eq("team_id", teamId)
      .eq("status", "pending")
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (data?.id)
      await client.rpc("respond_invitation_offer", {
        p_offer: data.id,
        p_accept: true,
      });
  } catch {
    // The pending offer remains: the person can still accept it from Inicio.
  }
}

/**
 * Redeems a team link for the signed-in person and redirects. Shared by the
 * «Unirme al equipo» button and by the profile step a link asked for, so the
 * person never has to confirm the join twice. `token` is already validated.
 */
export async function redeemLinkAndRedirect(token: string): Promise<never> {
  const client = await serverClient();
  const result = await client.rpc("redeem_member_link", { p_token: token });
  const data = result.data as {
    joined?: boolean;
    reason?: string;
    offer?: boolean;
    teamId?: string;
  } | null;
  if (!result.error && data?.joined === true) {
    // «Unirme al equipo» is the person's yes: the offer the link leaves is
    // accepted here, not asked again from Inicio. If that fails the offer
    // stays pending and Inicio still shows it.
    if (data.offer && data.teamId) await acceptLinkOffer(client, data.teamId);
    const jar = await cookies();
    jar.set(LINK_COOKIE, "", { ...linkCookieOptions(), maxAge: 0 });
    jar.set(LINK_CONSENT_COOKIE, "", { ...linkCookieOptions(), maxAge: 0 });
    redirect("/inicio");
  }
  if (!result.error && data?.reason === "needs_name") {
    // Only this explicit join attempt may authorize the profile step to retry.
    const access = await accessContext();
    if (access.state === "anonymous" || access.state === "unconfigured")
      redirect("/ingresar");
    const jar = await cookies();
    jar.set(LINK_COOKIE, token, {
      ...linkCookieOptions(),
      maxAge: 60 * 60,
    });
    jar.set(LINK_CONSENT_COOKIE, `${access.user.id}:${token}`, {
      ...linkCookieOptions(),
      maxAge: 60 * 60,
    });
    redirect("/completar-perfil");
  }
  redirect(
    `/unirse?t=${token}&r=${encodeURIComponent(result.error ? "error" : (data?.reason ?? "error"))}`,
  );
}
