"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { appBasePath } from "@/lib/app-path";
import {
  LINK_CONSENT_COOKIE,
  LINK_COOKIE,
  isLinkToken,
} from "@/lib/invitations";
import { redeemLinkAndRedirect, redeemPersonAndRedirect } from "./redeem";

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
  const jar = await cookies();
  jar.set(LINK_CONSENT_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  jar.set(LINK_COOKIE, token, {
    ...cookieOptions(),
    maxAge: 60 * 60,
  });
  const to = form.get("to");
  // The presentation comes back here, and the kept link is still waiting.
  if (to === "conoce") redirect("/conoce?invitacion");
  redirect(to === "registro" ? "/registro" : "/ingresar");
}

export async function dismissLink() {
  const jar = await cookies();
  jar.set(LINK_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  jar.set(LINK_CONSENT_COOKIE, "", { ...cookieOptions(), maxAge: 0 });
  redirect("/inicio");
}

/** The only place a link is used: signed in, confirmed by the person. */
export async function joinTeam(form: FormData) {
  const token = form.get("token");
  if (!isLinkToken(token)) redirect("/unirse");
  await redeemLinkAndRedirect(token);
}

/** Confirmation of a link made for one person, after reading the name. */
export async function joinAsPerson(form: FormData) {
  const token = form.get("token");
  if (!isLinkToken(token)) redirect("/unirse");
  await redeemPersonAndRedirect(token);
}
