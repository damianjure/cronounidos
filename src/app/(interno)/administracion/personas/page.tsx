import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-page";

export const metadata = { title: "Cuentas" };

// The list of accounts is now the people list of «Personas y equipos».
export default async function AdminPeople({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  // Same 404 as before for anyone who is not Admin.
  const a = await requireAdminPage();
  if (!a) return null;
  const params = await searchParams;
  const query = new URLSearchParams({ view: "personas" });
  if (params.error) query.set("error", params.error);
  if (params.ok) query.set("ok", params.ok);
  redirect(`/personas?${query}`);
}
