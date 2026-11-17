import { notFound, redirect } from "next/navigation";
import { z } from "zod";
import { requireAdminPage } from "@/lib/admin-page";
import { fichaPath, withFlag } from "@/lib/personas-tabs";

export const metadata = { title: "Ficha de cuenta" };

// The ficha of an account is now the ficha of its person («/personas/<id>»); an
// account not linked to a person yet opens by its user id. Old links keep working.
export default async function AdminMemberCard({
  params,
  searchParams,
}: {
  params: Promise<{ userId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const { userId } = await params;
  if (!z.uuid().safeParse(userId).success) notFound();
  const a = await requireAdminPage();
  if (!a) return null;
  const profile = await a.client
    .from("profiles")
    .select("person_id")
    .eq("org_id", a.orgId)
    .eq("user_id", userId)
    .maybeSingle();
  if (profile.error) throw new Error("No se pudo cargar la ficha.");
  const flags = await searchParams;
  const path = fichaPath(profile.data?.person_id ?? null, userId);
  const flag = flags.error
    ? `error=${encodeURIComponent(flags.error)}`
    : flags.ok
      ? `ok=${encodeURIComponent(flags.ok)}`
      : "";
  redirect(flag ? withFlag(path, flag) : path);
}
