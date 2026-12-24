import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BulkPeopleForm } from "@/components/directory/bulk-people-form";
import { requireAccess } from "@/lib/auth";
import { permissionRpc } from "@/lib/permission-rpc";
import { readAll } from "@/lib/read-all";

export const metadata = { title: "Cargar personas" };

export default async function BulkPeople() {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const permission = (name: "assign" | "administer") =>
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: name,
      p_team: null,
    });
  const [assign, admin, teams, roles, people, references] = await Promise.all([
    permission("assign"),
    permission("administer"),
    a.client
      .from("teams")
      .select("id,name,area_key")
      .eq("org_id", a.orgId)
      .eq("active", true)
      .order("name"),
    a.client
      .from("roles")
      .select("id,name,team_id")
      .eq("org_id", a.orgId)
      .eq("active", true)
      .order("name"),
    readAll(
      () =>
        a.client
          .from("people")
          .select("id,first_name,last_name")
          .eq("org_id", a.orgId),
      ["id"],
    ),
    a.client.rpc("directory_team_references", { p_org: a.orgId }),
  ]);
  if (!assign.data) notFound();
  if (teams.error || roles.error || people.error)
    throw new Error("No se pudo cargar el directorio.");
  // Same rule as the single form: a team with a Responsable takes new people
  // only from whoever manages its list; the others ask one by one.
  let allowed = teams.data ?? [];
  if (!admin.data) {
    if (references.error) throw new Error("No se pudo cargar el directorio.");
    const led = new Set(
      ((references.data ?? []) as { label: string }[]).map((r) => r.label),
    );
    const manage = await Promise.all(
      allowed.map((t) =>
        a.client.rpc("can_edit_team_list", { p_org: a.orgId, p_team: t.id }),
      ),
    );
    allowed = allowed.filter(
      (t, i) =>
        t.area_key === "program" ||
        manage[i]?.data === true ||
        !led.has(`Responsable · ${t.name}`),
    );
  }
  return (
    <>
      <Link className="back-link" href="/personas">
        <ChevronLeft size={18} aria-hidden="true" />
        Personas y equipos
      </Link>
      <div className="page-heading">
        <h1>Cargar personas</h1>
      </div>
      <BulkPeopleForm
        teams={allowed.map((t) => ({
          id: t.id as string,
          name: t.name as string,
        }))}
        roles={(roles.data ?? [])
          .filter((r) => r.team_id)
          .map((r) => ({
            id: r.id as string,
            name: r.name as string,
            teamId: r.team_id as string,
          }))}
        existing={(people.data ?? []).map((p) => ({
          id: p.id as string,
          name: `${p.first_name} ${p.last_name}`,
        }))}
      />
    </>
  );
}
