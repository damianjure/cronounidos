"use server";
import { revalidatePath } from "next/cache";
import { requireAccess } from "@/lib/auth";

// Dismisses the first-entry summary for good; failing leaves it visible.
export async function acknowledgeWelcome() {
  const access = await requireAccess();
  if (access.state !== "approved") return;
  await access.client.rpc("acknowledge_welcome");
  revalidatePath("/inicio");
}
