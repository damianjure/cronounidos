"use server";
import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { requireAccess } from "@/lib/auth";

// Dismisses the first-entry summary for good; failing leaves it visible.
export async function acknowledgeWelcome() {
  const access = await requireAccess();
  if (access.state !== "approved") return;
  await access.client.rpc("acknowledge_welcome");
  revalidatePath("/inicio");
}

// Hides «Primeros pasos» on this device (a cookie, no database): clearing it
// brings the card back. Only the card's own dismissal, never account data.
export async function dismissFirstSteps() {
  const access = await requireAccess();
  if (access.state !== "approved") return;
  (await cookies()).set("primeros-pasos-descartado", "1", {
    maxAge: 60 * 60 * 24 * 365,
    path: "/",
    sameSite: "lax",
    httpOnly: true,
  });
  revalidatePath("/inicio");
}
