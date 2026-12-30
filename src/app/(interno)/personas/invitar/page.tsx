import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { loadAddPeople } from "@/app/(interno)/agregar-persona-actions";
import { InviteManyForm } from "@/components/invitaciones/invite-many-form";
import { inviteManyTeams } from "@/lib/add-person";
import { requireAccess } from "@/lib/auth";
import { invitees } from "@/lib/invite-many";
import { readAll } from "@/lib/read-all";

export const metadata = { title: "Invitar a varios" };

/**
 * «Invitar a varios»: the people of one team without an account, invited in one
 * go. Nothing here grants anything: the database says which teams, who can be
 * invited and which emails this account may see, and checks every invitation.
 */
export default async function InviteMany({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const params = await searchParams;
  const addable = await a.client.rpc("list_addable_teams", { p_org: a.orgId });
  if (addable.error) throw new Error("No se pudieron cargar los equipos.");
  const teams = inviteManyTeams(addable.data);
  const team = params.equipo
    ? teams.find((t) => t.id === params.equipo)
    : teams[0];
  if (!team) notFound();
  const [people, contacts, links] = await Promise.all([
    loadAddPeople(team),
    readAll(
      () =>
        a.client
          .from("person_contacts")
          .select("person_id,email")
          .eq("org_id", a.orgId)
          .not("email", "is", null),
      ["person_id"],
    ),
    readAll(
      () =>
        a.client
          .from("member_invite_links")
          .select("id,person_id")
          .eq("org_id", a.orgId)
          .not("person_id", "is", null)
          .is("redeemed_at", null)
          .is("cancelled_at", null)
          .gt("expires_at", new Date().toISOString()),
      ["id"],
    ),
  ]);
  if (!people || contacts.error || links.error)
    throw new Error("No se pudo cargar el equipo.");
  const ids = people.rows.flatMap((r) =>
    r.action === "invite" && r.person ? [r.person] : [],
  );
  const targets = ids.length
    ? await a.client.rpc("person_link_targets", {
        p_org: a.orgId,
        p_people: ids,
      })
    : { data: [], error: null };
  if (targets.error) throw new Error("No se pudo cargar el equipo.");
  const fromTeam = params.desde === "equipo";
  const loaded = Number(params.cargadas);
  const back = fromTeam
    ? { href: `/mi-area/equipo?area=${team.id}`, label: "Equipo" }
    : { href: "/personas", label: "Personas y equipos" };
  return (
    <>
      <Link className="back-link" href={back.href}>
        <ChevronLeft size={18} aria-hidden="true" />
        {back.label}
      </Link>
      <div className="page-heading">
        <h1>Invitar a varios</h1>
      </div>
      <InviteManyForm
        // Another team is another list.
        key={team.id}
        team={{ id: team.id, name: team.name }}
        teams={
          fromTeam || params.cargadas
            ? []
            : teams.map((t) => ({ id: t.id, name: t.name }))
        }
        people={invitees(people.rows, {
          emails: new Map(
            (contacts.data ?? []).map((c) => [
              c.person_id as string,
              c.email as string,
            ]),
          ),
          linkable: new Set(
            ((targets.data ?? []) as { person: string; team: string }[])
              .filter((t) => t.team === team.id)
              .map((t) => t.person),
          ),
          linked: new Set((links.data ?? []).map((l) => l.person_id as string)),
        })}
        loaded={Number.isInteger(loaded) && loaded > 0 ? loaded : 0}
        back={back.href}
      />
    </>
  );
}
