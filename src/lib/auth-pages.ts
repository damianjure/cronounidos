import "server-only";
import { notFound, redirect } from "next/navigation";
import { cookies } from "next/headers";
import { accessContext } from "@/lib/auth";
import { LINK_COOKIE, isLinkToken } from "@/lib/invitations";

/** A member link kept while the person signed in takes them to confirm it. */
export async function resumeMemberLink() {
  let saved: string | undefined;
  try {
    saved = (await cookies()).get(LINK_COOKIE)?.value;
  } catch {
    return; // no request to read a cookie from: nothing to resume
  }
  if (isLinkToken(saved)) redirect("/unirse");
}

export async function requireDemoSession() {
  const localUrl = /^http:\/\/127\.0\.0\.1:54321\/?$/;
  const localE2E =
    process.env.CRONO_ENABLE_TEST_DEMOS === "1" &&
    localUrl.test(process.env.E2E_SUPABASE_URL ?? "") &&
    localUrl.test(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "");
  if (process.env.NODE_ENV === "production" && !localE2E) notFound();
  const access = await accessContext();
  if (access.state === "anonymous" || access.state === "unconfigured")
    notFound();
}

export async function redirectSignedIn() {
  const access = await accessContext();
  if (access.state === "approved" || access.state === "pending")
    await resumeMemberLink();
  if (access.state === "approved") redirect("/inicio");
  if (access.state === "pending") redirect("/pendiente");
}
