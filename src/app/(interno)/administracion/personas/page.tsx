import { notFound } from "next/navigation";
import Link from "next/link";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { requireAccess } from "@/lib/auth";
import {
  levelLabel,
  specialRoleLabel,
  type AreaLevel,
  type SpecialRole,
} from "@/lib/area-roles";

type Profile = { display_name: string; email: string | null } | null;

/** Admin · Personas con pendientes: pending accounts first, then everyone's roles. */
export const metadata = { title: "Personas y accesos" };

export default async function AdminPeople({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const { data: allowed, error: permError } = await a.client.rpc(
    "has_permission",
    { p_org: a.orgId, p_permission: "administer", p_team: null },
  );
  if (permError) throw new Error("No se pudieron verificar los permisos.");
  if (!allowed) notFound();
  const [members, areaRoles, specials, pastors, teams] = await Promise.all([
    a.client
      .from("memberships")
      .select("user_id,status,profiles(display_name,email)")
      .eq("org_id", a.orgId)
      .not("status", "in", "(suspended,deleted)"),
    a.client
      .from("area_roles")
      .select("user_id,team_id,level")
      .eq("org_id", a.orgId),
    a.client.from("special_roles").select("user_id,role").eq("org_id", a.orgId),
    a.client.from("pastor_access").select("user_id").eq("org_id", a.orgId),
    a.client
      .from("teams")
      .select("id,name")
      .eq("org_id", a.orgId)
      .order("name"),
  ]);
  if (
    members.error ||
    areaRoles.error ||
    specials.error ||
    pastors.error ||
    teams.error
  )
    throw new Error("No se pudieron cargar las personas.");
  const params = await searchParams;
  const name = (p: unknown, fallback: string) =>
    (p as Profile)?.display_name || fallback;
  const pendingMembers = (members.data ?? []).filter(
    (m) => m.status === "pending",
  );
  const approved = (members.data ?? []).filter((m) => m.status === "approved");
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Personas</h1>
          <p className="muted">
            Aprobá cuentas y definí el rol de cada persona por área.
          </p>
        </div>
      </div>
      <AdminTabs current="personas" />
      {params.ok === "eliminada" && (
        <p role="status" className="notice">
          Cuenta eliminada. Se bloqueó el ingreso y se borraron los datos de
          perfil; la persona, sus asignaciones y su historial se conservan.
        </p>
      )}
      {params.error && (
        <p role="alert" className="notice error">
          No se completó la operación. Revisá los datos.
        </p>
      )}
      <section className="panel" aria-label="Cuentas pendientes">
        <h2>
          Con pendientes <span className="pill">{pendingMembers.length}</span>
        </h2>
        {pendingMembers.length === 0 && (
          <p className="muted">No hay cuentas esperando aprobación.</p>
        )}
        <ul className="member-list">
          {pendingMembers.map((m) => (
            <li key={m.user_id} className="member-row">
              <strong>{name(m.profiles, m.user_id)}</strong>
              <p className="muted">
                {(m.profiles as unknown as Profile)?.email ||
                  "Correo no disponible"}
              </p>
              <Link
                className="button button-primary"
                href={`/administracion/personas/${m.user_id}`}
              >
                Revisar y aprobar
              </Link>
            </li>
          ))}
        </ul>
      </section>
      <section
        className="panel"
        style={{ marginTop: 24 }}
        aria-label="Personas aprobadas"
      >
        <h2>Con acceso</h2>
        <ul className="member-list">
          {approved.map((m) => {
            const special =
              (specials.data?.find((s) => s.user_id === m.user_id)?.role as
                SpecialRole | undefined) ?? null;
            const mine = (areaRoles.data ?? []).filter(
              (r) => r.user_id === m.user_id,
            );
            return (
              <li key={m.user_id} className="member-row">
                <h3>
                  {name(m.profiles, m.user_id)}{" "}
                  {special && (
                    <span className="pill">{specialRoleLabel(special)}</span>
                  )}
                  {pastors.data?.some((x) => x.user_id === m.user_id) && (
                    <span className="pill">{specialRoleLabel("consulta")}</span>
                  )}
                </h3>
                <p className="muted">
                  {mine.length
                    ? mine
                        .map(
                          (r) =>
                            `${teams.data?.find((t) => t.id === r.team_id)?.name ?? "Área"}: ${levelLabel(r.level as AreaLevel)}`,
                        )
                        .join(" · ")
                    : "Sin áreas asignadas"}
                </p>
                <Link
                  className="button button-outline"
                  href={`/administracion/personas/${m.user_id}`}
                >
                  Editar acceso
                </Link>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
