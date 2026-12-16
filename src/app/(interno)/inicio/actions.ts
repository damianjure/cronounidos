"use server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { accessContext, requireAccess } from "@/lib/auth";
import { logEvent } from "@/lib/log";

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

/**
 * What used to run on every render of Inicio, now once per visit, after the
 * page is on screen (AccountSync): an account that already exists receives a
 * pending invitation (it adds access, never replaces it), and every approved
 * account gets its own directory person (never a duplicate of one that matches
 * its verified email; that one is still confirmed). Both RPC are idempotent.
 * A prefetch or a render never writes. Failures never block anything: the page
 * stays as it was. When something changed, Inicio is revalidated and the
 * open page refreshes with the new access or person.
 */
export async function syncMyAccount(): Promise<{ changed: boolean }> {
  let access;
  try {
    access = await accessContext();
  } catch {
    return { changed: false };
  }
  // Same entry as Inicio: approved and past «Completá tus datos».
  if (access.state !== "approved" || access.profileComplete === false)
    return { changed: false };
  let changed = false;
  try {
    const claim = await access.client.rpc("claim_my_invitation");
    // Supabase answers failures as values: log the code, never the details.
    if (claim.error)
      logEvent("warn", "claim_my_invitation_failed", {
        code: claim.error.code ?? "unknown",
      });
    else if (claimChanged(claim.data)) changed = true;
  } catch {
    /* the page stays as it was */
  }
  try {
    const ensured = await access.client.rpc("ensure_my_person");
    if (!ensured.error && ensured.data?.reason === "created") changed = true;
  } catch {
    /* the page stays as it was */
  }
  if (changed) revalidatePath("/inicio");
  return { changed };
}

/** An invitation applied access, or linked the account to its person. */
function claimChanged(data: unknown) {
  const parsed = z
    .object({
      approved: z.boolean().optional(),
      linked: z.boolean().optional(),
    })
    .safeParse(data);
  return parsed.success && (!!parsed.data.approved || !!parsed.data.linked);
}
