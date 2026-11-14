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

// Hides «Primeros pasos» for this account (one row of its own, behind RLS);
// deleting the row brings the card back. A failed write leaves it visible.
export async function dismissFirstSteps() {
  const access = await requireAccess();
  if (access.state !== "approved") return;
  await access.client
    .from("first_steps_dismissals")
    .upsert(
      { user_id: access.user.id },
      { onConflict: "user_id", ignoreDuplicates: true },
    );
  revalidatePath("/inicio");
}
