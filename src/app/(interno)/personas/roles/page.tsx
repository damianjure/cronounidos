import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BulkRolesForm } from "@/components/directory/bulk-roles-form";
import { requireAccess } from "@/lib/auth";
import { suggestedRoles } from "@/lib/role-suggestions";
import { permissionRpc } from "@/lib/permission-rpc";

export const metadata = { title: "Funciones" };

export default async function BulkRoles({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string }>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const [teams, roles] = await Promise.all([
    a.client
      .from("teams")
      .select("id,name,area_key")
      .eq("org_id", a.orgId)
      .eq("active", true)
      .order("name"),
    a.client.from("roles").select("team_id,name").eq("org_id", a.orgId),
  ]);
  if (teams.error || roles.error)
    throw new Error("No se pudieron consultar los equipos.");
  const allowed = await Promise.all(
    (teams.data ?? []).map((t) =>
      a.client.rpc("can_edit_roles_in", { p_org: a.orgId, p_team: t.id }),
    ),
  );
  const editable = (teams.data ?? [])
    .filter((_, i) => allowed[i]?.data === true)
    .map((t) => ({
      id: t.id as string,
      name: t.name as string,
      suggested: suggestedRoles(
        { id: t.id as string, areaKey: t.area_key as string | null },
        roles.data ?? [],
      ),
    }));
  if (!editable.length) notFound();
  const saved = (await searchParams).ok === "1";
  // «Cargar personas» needs the same permission that screen asks for.
  const addPeople =
    saved &&
    (
      await permissionRpc(a.client, "has_permission", {
        p_org: a.orgId,
        p_permission: "assign",
        p_team: null,
      })
    ).data === true;
  return (
    <>
      <Link className="back-link" href="/inicio">
        <ChevronLeft size={18} aria-hidden="true" />
        Inicio
      </Link>
      <div className="page-heading">
        <h1>Funciones</h1>
      </div>
      {saved && (
        <p className="notice" role="status">
          Funciones guardadas.
        </p>
      )}
      {/* The key starts the form over once the saved roles leave the list. */}
      <BulkRolesForm
        key={editable.map((t) => `${t.id}:${t.suggested}`).join("|")}
        teams={editable}
        nextHref={addPeople ? "/personas/cargar" : undefined}
      />
    </>
  );
}
