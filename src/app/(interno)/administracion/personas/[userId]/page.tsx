import Link from "next/link";
import { AdminTabs } from "@/components/admin/admin-tabs";
import { notFound } from "next/navigation";
import { z } from "zod";
import { SubmitButton } from "@/components/submit-button";
import { requireAdminPage } from "@/lib/admin-page";
import {
  accessSummary,
  selectableLevels,
  levelChoiceLabel,
  assignableSpecialRoles,
  specialRoleLabel,
  type SpecialRole,
} from "@/lib/area-roles";
import { deleteMemberAccount, saveMemberAccess } from "../actions";

type Profile = {
  display_name: string;
  email: string | null;
  person_id: string | null;
} | null;

/** Admin · aprobar ficha: link person, area roles, special role, then the summary. */
export const metadata = { title: "Ficha de persona" };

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
  const [member, people, teams, areaRoles, special, pastor, grants] =
    await Promise.all([
      a.client
        .from("memberships")
        .select("status,profiles(display_name,email,person_id)")
        .eq("org_id", a.orgId)
        .eq("user_id", userId)
        .maybeSingle(),
      a.client
        .from("people")
        .select("id,first_name,last_name")
        .eq("org_id", a.orgId)
        .order("last_name"),
      // All teams: archived ones are not selectable, but roles held in them
      // must travel with the form (see archivedRoles).
      a.client
        .from("teams")
        .select("id,name,active")
        .eq("org_id", a.orgId)
        .order("name"),
      a.client
        .from("area_roles")
        .select("team_id,level")
        .eq("org_id", a.orgId)
        .eq("user_id", userId),
      a.client
        .from("special_roles")
        .select("role")
        .eq("org_id", a.orgId)
        .eq("user_id", userId)
        .maybeSingle(),
      a.client
        .from("pastor_access")
        .select("user_id")
        .eq("org_id", a.orgId)
        .eq("user_id", userId)
        .maybeSingle(),
      a.client
        .from("permission_grants")
        .select("permission,team_id")
        .eq("org_id", a.orgId)
        .eq("subject_user_id", userId),
    ]);
  if (
    member.error ||
    people.error ||
    teams.error ||
    areaRoles.error ||
    special.error ||
    pastor.error ||
    grants.error
  )
    throw new Error("No se pudo cargar la ficha.");
  if (!member.data || member.data.status === "deleted") notFound();
  const { data: preview, error: previewError } = await a.client.rpc(
    "account_deletion_preview",
    { p_org: a.orgId, p_user: userId },
  );
  // A failed read is not «no consequences»: the delete form stays hidden until
  // the real effects can be shown.
  const previewFailed =
    Boolean(previewError) || !preview || typeof preview !== "object";
  const effects = (preview ?? {}) as {
    future_assignments?: number;
    open_tasks?: number;
    leads_teams?: string[];
    member_teams?: string[];
    removes_login?: boolean;
    identities?: number;
    shared_account?: boolean;
  };
  const profile = member.data.profiles as unknown as Profile;
  const pending = member.data.status === "pending";
  const activeTeams = (teams.data ?? []).filter((t) => t.active);
  // The save replaces ALL of the account's area roles with what the form
  // sends, and the form only offers active teams: roles in archived teams are
  // sent back as hidden fields so saving does not delete them (ADM-1).
  const archivedRoles = (teams.data ?? [])
    .filter((t) => !t.active)
    .map((t) => ({
      id: t.id,
      name: t.name,
      level: areaRoles.data?.find((r) => r.team_id === t.id)?.level ?? "",
    }))
    .filter((t) => t.level !== "");
  const levelOf = (team: string) =>
    areaRoles.data?.find((r) => r.team_id === team)?.level ?? "";
  const currentSpecial =
    (special.data?.role as SpecialRole | undefined) ?? null;
  const isPastor = !!pastor.data;
  const summary = accessSummary(grants.data ?? [], activeTeams);
  const flags = await searchParams;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>{pending ? "Aprobar ficha" : "Ficha"}</h1>
          <p className="muted">
            {profile?.display_name || userId} ·{" "}
            {profile?.email || "Correo no disponible"}
          </p>
        </div>
        <Link className="button button-outline" href="/administracion/personas">
          Volver a personas
        </Link>
      </div>
      <AdminTabs current="personas" />
      {flags.error && (
        <p role="alert" className="notice error">
          {flags.error === "eliminar-confirmar"
            ? "Para eliminar la cuenta tenés que marcar la confirmación."
            : flags.error === "eliminar"
              ? "No se pudo eliminar la cuenta."
              : flags.error === "cambio"
                ? "Los cargos de esta persona cambiaron mientras tenías la ficha abierta (por ejemplo, aceptó una propuesta). No guardamos nada: revisá lo nuevo y volvé a intentar."
                : flags.error === "limite"
                  ? "Un equipo puede tener hasta 4 Responsables. Quitá a alguien de ese equipo antes de sumar otra persona."
                  : "No se pudo guardar la ficha. Revisá los datos e intentá de nuevo."}
        </p>
      )}
      {flags.ok && (
        <p role="status" className="notice">
          Ficha guardada.
        </p>
      )}
      <form action={saveMemberAccess} className="panel">
        <input type="hidden" name="orgId" value={a.orgId} />
        <input type="hidden" name="userId" value={userId} />
        <input
          type="hidden"
          name="expected"
          value={JSON.stringify(
            Object.fromEntries(
              (areaRoles.data ?? []).map((r) => [r.team_id, r.level]),
            ),
          )}
        />
        <h2>1. Persona del directorio</h2>
        <label className="field">
          Vincular con
          <select name="personId" defaultValue={profile?.person_id ?? ""}>
            <option value="">Sin vincular</option>
            {people.data?.map((p) => (
              <option key={p.id} value={p.id}>
                {p.first_name} {p.last_name}
              </option>
            ))}
          </select>
        </label>
        <h2>2. Rol por área</h2>
        <p className="muted">
          Pertenecer a un área no abre todas las reuniones. La función
          (camarógrafo, pastor) no concede permisos.
        </p>
        <ul className="member-list">
          {activeTeams.map((t) => (
            <li key={t.id}>
              <label className="field">
                {t.name}
                <select name={`area:${t.id}`} defaultValue={levelOf(t.id)}>
                  <option value="">Sin rol en esta área</option>
                  {selectableLevels().map((l) => (
                    <option key={l} value={l}>
                      {levelChoiceLabel(l)}
                    </option>
                  ))}
                </select>
              </label>
            </li>
          ))}
        </ul>
        {archivedRoles.length > 0 && (
          <p className="muted">
            Cargos en equipos archivados (se conservan al guardar):{" "}
            {archivedRoles
              .map(
                (t) =>
                  `${t.name} (${t.level === "responsible" ? "Responsable" : "Integrante"})`,
              )
              .join(", ")}
            .
          </p>
        )}
        {archivedRoles.map((t) => (
          <input
            key={t.id}
            type="hidden"
            name={`area:${t.id}`}
            value={t.level}
          />
        ))}
        <h2>3. Rol especial (opcional)</h2>
        <label className="field">
          Rol especial
          <select name="special" defaultValue={currentSpecial ?? ""}>
            <option value="">{specialRoleLabel(null)}</option>
            {assignableSpecialRoles.map((r) => (
              <option key={r} value={r}>
                {specialRoleLabel(r)}
              </option>
            ))}
          </select>
        </label>
        <p className="muted">
          Admin puede todo, incluso conducir el vivo, sin necesitar Producción.
        </p>
        <label className="check-row">
          <input type="checkbox" name="pastor" defaultChecked={isPastor} />
          Pastor
        </label>
        <p className="muted">
          Se suma a cualquier otro acceso y no amplía ninguno: recibe pedidos y
          lee la agenda.
        </p>
        <SubmitButton>
          {pending ? "Aprobar y guardar" : "Guardar ficha"}
        </SubmitButton>
      </form>
      <section
        className="panel"
        style={{ marginTop: 24 }}
        aria-label="Resumen de acceso"
      >
        <h2>Resumen de lo guardado</h2>
        <dl className="facts">
          <dt>Puede ver</dt>
          <dd>{summary.view.join(", ")}</dd>
          <dt>Puede publicar</dt>
          <dd>{summary.publish ? "Sí" : "No"}</dd>
          <dt>Puede conducir</dt>
          <dd>{summary.conduct ? "Sí" : "No"}</dd>
          <dt>Hasta cuándo</dt>
          <dd>{summary.until}</dd>
        </dl>
        {pending && (
          <p className="muted">
            La cuenta sigue pendiente hasta guardar la ficha.
          </p>
        )}
      </section>
      {userId !== a.user.id && (
        <section
          className="panel"
          style={{ marginTop: 24 }}
          aria-label="Eliminar cuenta"
        >
          <h2>Eliminar cuenta</h2>
          {previewFailed ? (
            <p role="alert" className="muted">
              No pudimos calcular qué cambia al eliminar esta cuenta. Recargá la
              página; por seguridad no se ofrece eliminar sin ver las
              consecuencias.
            </p>
          ) : (
            <>
              <p className="muted">
                Es definitivo y no se puede deshacer.{" "}
                {effects.shared_account
                  ? "Esta cuenta también pertenece a otra organización: solo sale de esta; su ingreso y sus datos de perfil no se tocan."
                  : "La persona deja de poder ingresar, se quitan sus formas de ingreso y se borran sus datos de perfil (correo, teléfono, fecha de nacimiento, foto y nombre de la cuenta)."}{" "}
                La persona en el directorio, sus asignaciones y su historial se
                conservan.
              </p>
              <ul className="effects">
                {effects.removes_login && (
                  <li>
                    Se bloquea el ingreso y{" "}
                    {(effects.identities ?? 0) === 1
                      ? "se quita 1 forma de ingreso"
                      : `se quitan ${effects.identities ?? 0} formas de ingreso`}
                  </li>
                )}
                <li>
                  Asignaciones futuras que quedan para revisión:{" "}
                  <strong>{effects.future_assignments ?? 0}</strong>
                </li>
                <li>
                  Tareas abiertas asignadas:{" "}
                  <strong>{effects.open_tasks ?? 0}</strong>
                </li>
                {(effects.leads_teams ?? []).length > 0 && (
                  <li>
                    Deja sin Responsable a:{" "}
                    {(effects.leads_teams ?? []).join(", ")}
                  </li>
                )}
                {(effects.member_teams ?? []).length > 0 && (
                  <li>Sale de: {(effects.member_teams ?? []).join(", ")}</li>
                )}
              </ul>
              <form action={deleteMemberAccount}>
                <input type="hidden" name="orgId" value={a.orgId} />
                <input type="hidden" name="userId" value={userId} />
                <label className="check-row">
                  <input type="checkbox" name="confirm" />
                  Entiendo que es definitivo: se quita el ingreso y se borran
                  los datos de perfil
                </label>
                <SubmitButton>
                  Eliminar cuenta
                  {profile?.display_name ? ` de ${profile.display_name}` : ""}
                </SubmitButton>
              </form>
            </>
          )}
        </section>
      )}
    </>
  );
}
