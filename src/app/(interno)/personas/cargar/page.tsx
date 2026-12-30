import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { BulkPeopleForm } from "@/components/directory/bulk-people-form";
import { addableTeams, inviteManyTeams } from "@/lib/add-person";
import { requireAccess } from "@/lib/auth";
import { permissionRpc } from "@/lib/permission-rpc";
import { readAll } from "@/lib/read-all";

export const metadata = { title: "Cargar personas" };

export default async function BulkPeople() {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const [assign, contacts, teams, roles, people, addable] = await Promise.all([
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: "assign",
      p_team: null,
    }),
    permissionRpc(a.client, "has_permission", {
      p_org: a.orgId,
      p_permission: "manage_contacts",
      p_team: null,
    }),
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
    a.client.rpc("list_addable_teams", { p_org: a.orgId }),
  ]);
  if (!assign.data) notFound();
  if (teams.error || roles.error || people.error || addable.error)
    throw new Error("No se pudo cargar el directorio.");
  // Only the teams where this account adds directly: the others confirm person
  // by person, from «Agregar persona».
  const direct = new Set(
    addableTeams(addable.data)
      .filter((t) => t.mode === "direct")
      .map((t) => t.id),
  );
  const allowed = (teams.data ?? []).filter((t) => direct.has(t.id));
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
        emails={contacts.data === true}
        invitable={inviteManyTeams(addable.data).map((t) => t.id)}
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
