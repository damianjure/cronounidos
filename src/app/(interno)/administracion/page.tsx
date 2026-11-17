import { redirect } from "next/navigation";
import { requireAdminPage } from "@/lib/admin-page";
import { legacyAdminView } from "@/lib/personas-tabs";

export const metadata = { title: "Administración" };

// Accesos moved to «Personas y equipos» («Por aprobar» and «Invitaciones»).
// Emails, notices and the account actions still point here: the address keeps
// answering and carries the notice (error / ok) to the right tab.
export default async function Admin({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  // Same 404 as before for anyone who is not Admin.
  const a = await requireAdminPage();
  if (!a) return null;
  const params = await searchParams;
  const query = new URLSearchParams({ view: legacyAdminView(params.vista) });
  if (params.error) query.set("error", params.error);
  if (params.ok) query.set("ok", params.ok);
  redirect(`/personas?${query}`);
}
