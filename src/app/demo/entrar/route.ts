import { randomBytes } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { localLoginEnabled } from "@/lib/local-login";
import { adminClient } from "@/lib/supabase/admin";
import { serverClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

const EMAIL = "local-dev@cronounidos.invalid";

/** Signs in a fictitious approved member on the local stack, with a real session. */
export async function GET() {
  if (!localLoginEnabled()) notFound();
  const admin = adminClient();
  const password = randomBytes(18).toString("base64url");

  const org = await admin
    .from("organizations")
    .select("id")
    .order("id", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!org.data) return text("No hay ninguna organización en la base local.");

  const found = await admin.auth.admin.listUsers({ page: 1, perPage: 1000 });
  const existing = found.data?.users.find((u) => u.email === EMAIL);
  const user = existing
    ? await admin.auth.admin.updateUserById(existing.id, { password })
    : await admin.auth.admin.createUser({
        email: EMAIL,
        password,
        email_confirm: true,
      });
  const userId = user.data.user?.id;
  if (!userId) return text("No se pudo preparar el usuario de prueba.");

  await admin
    .from("memberships")
    .upsert(
      { org_id: org.data.id, user_id: userId, status: "approved" },
      { onConflict: "org_id,user_id" },
    );
  await admin
    .from("profiles")
    .update({ approved_at: new Date().toISOString() })
    .eq("user_id", userId);

  const client = await serverClient();
  const signed = await client.auth.signInWithPassword({
    email: EMAIL,
    password,
  });
  if (signed.error) return text("No se pudo iniciar la sesión de prueba.");
  redirect("/inicio");
}

function text(message: string) {
  return new Response(message, { status: 500 });
}
