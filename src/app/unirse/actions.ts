"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appBasePath } from "@/lib/app-path";
import { LINK_COOKIE, isLinkToken } from "@/lib/invitations";
import { serverClient } from "@/lib/supabase/server";

const cookieOptions = () => ({
  httpOnly: true,
  sameSite: "lax" as const,
  secure: process.env.NODE_ENV === "production",
  path: appBasePath() || "/",
});

/** Keeps the link while the person signs in or signs up. Consumes nothing. */
export async function rememberLink(form: FormData) {
  const token = form.get("token");
  if (!isLinkToken(token)) redirect("/unirse");
  (await cookies()).set(LINK_COOKIE, token, {
    ...cookieOptions(),
    maxAge: 60 * 60,
  });
  redirect(form.get("to") === "registro" ? "/registro" : "/ingresar");
}

export async function dismissLink() {
  (await cookies()).set(LINK_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  redirect("/inicio");
}

/** The only place a link is used: signed in, confirmed by the person. */
export async function joinTeam(form: FormData) {
  const token = form.get("token");
  if (!isLinkToken(token)) redirect("/unirse");
  const client = await serverClient();
  const result = await client.rpc("redeem_member_link", { p_token: token });
  const data = result.data as { joined?: boolean; reason?: string } | null;
  if (!result.error && data?.joined === true) {
    (await cookies()).set(LINK_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
    redirect("/inicio");
  }
  if (!result.error && data?.reason === "needs_name") {
    // Nothing was consumed: keep the link, ask for the name, come back here.
    (await cookies()).set(LINK_COOKIE, token, {
      ...cookieOptions(),
      maxAge: 60 * 60,
    });
    redirect("/completar-perfil");
  }
  redirect(
    `/unirse?t=${token}&r=${encodeURIComponent(result.error ? "error" : (data?.reason ?? "error"))}`,
  );
}
