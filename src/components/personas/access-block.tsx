import { KeepForm } from "@/components/keep-form";
import { ConfirmForm } from "@/components/confirm-form";
import { SubmitButton } from "@/components/submit-button";
import { PERMISSION_OPTIONS, permissionLabel } from "@/lib/permission-labels";
import {
  describeRole,
  levelRoleKey,
  selectableLevels,
  levelChoiceLabel,
  assignableSpecialRoles,
  specialRoleLabel,
  type SpecialRole,
} from "@/lib/area-roles";
import { RoleSelect } from "./role-select";
import { PersonLinkField } from "./person-link-field";
import { findPersonMatches } from "@/lib/person-matches";
import type { SupabaseClient } from "@supabase/supabase-js";
import { notFound } from "next/navigation";
import {
  approveMember,
  dismissAccountReview,
  grantPermission,
  revokePermission,
  suspendMember,
} from "@/app/(interno)/administracion/actions";
import {
  deleteMemberAccount,
  saveMemberAccess,
} from "@/app/(interno)/administracion/personas/actions";
import { rejectedLabel } from "@/lib/account-review";
import { fichaPath } from "@/lib/personas-tabs";
import { readAll } from "@/lib/read-all";

type Profile = {
  display_name: string;
  first_name: string | null;
  last_name: string | null;
  email: string | null;
  person_id: string | null;
  phone?: string | null;
} | null;

/** Directory people without an account that look like this unlinked one. */
async function peopleLike(
  client: SupabaseClient,
  orgId: string,
  profile: Profile,
  people: { id: string; first_name: string; last_name: string }[],
) {
  const [contacts, linked] = await Promise.all([
    client
      .from("person_contacts")
      .select("person_id,email")
      .eq("org_id", orgId),
    client.from("profiles").select("person_id").eq("org_id", orgId),
  ]);
  if (contacts.error || linked.error)
    throw new Error("No se pudo cargar la ficha.");
  const emails = new Map(
    (contacts.data ?? []).map((c) => [c.person_id, c.email as string | null]),
  );
  const taken = new Set((linked.data ?? []).map((p) => p.person_id));
  // Same name ensure_my_person would give the new person; «Nueva cuenta» is
  // the profile's placeholder, not a name.
  const shown = profile?.display_name?.trim() ?? "";
  const first =
    profile?.first_name?.trim() || (shown === "Nueva cuenta" ? "" : shown);
  const last = profile?.first_name?.trim()
    ? (profile.last_name?.trim() ?? "")
    : "";
  return findPersonMatches(
    people
      .filter((p) => !taken.has(p.id))
      .map((p) => ({
        id: p.id,
        name: `${p.first_name} ${p.last_name}`,
        email: emails.get(p.id) ?? null,
      })),
    { firstName: first, lastName: last, email: profile?.email ?? "" },
  );
}

/** What the block reads, so the ficha can ask for it with its own reads. */
export const loadAccess = (
  client: SupabaseClient,
  orgId: string,
  userId: string,
) =>
  Promise.all([
    client
      .from("memberships")
      .select(
        "status,rejected_at,profiles(display_name,first_name,last_name,email,person_id,phone)",
      )
      .eq("org_id", orgId)
      .eq("user_id", userId)
      .maybeSingle(),
    readAll(
      () =>
        client
          .from("people")
          .select("id,first_name,last_name")
          .eq("org_id", orgId)
          .order("last_name"),
      ["id"],
    ),
    // All teams: archived ones are not selectable, but roles held in them
    // must travel with the form (see archivedRoles).
    client
      .from("teams")
      .select("id,name,active,area_key")
      .eq("org_id", orgId)
      .order("name"),
    client
      .from("area_roles")
      .select("team_id,level")
      .eq("org_id", orgId)
      .eq("user_id", userId),
    client
      .from("special_roles")
      .select("role")
      .eq("org_id", orgId)
      .eq("user_id", userId)
      .maybeSingle(),
    client
      .from("pastor_access")
      .select("user_id")
      .eq("org_id", orgId)
      .eq("user_id", userId)
      .maybeSingle(),
    client
      .from("permission_grants")
      .select("id,permission,team_id,source")
      .eq("org_id", orgId)
      .eq("subject_user_id", userId),

    client.rpc("account_deletion_preview", { p_org: orgId, p_user: userId }),
    // «Pidió que revisen su cuenta», still waiting (the viewer's own notice).
    client
      .from("assignment_notifications")
      .select("id")
      .eq("org_id", orgId)
      .eq("kind", "account_review_requested")
      .eq("payload_json->>requested_by", userId)
      .is("payload_json->>resolved", null)
      .limit(1),
  ]);

// The «Acceso» block of the ficha (Admin only): approve and set the level in
// each team, special role, suspend, and, folded under «Avanzado», the fine
// permissions and «Eliminar cuenta». Every action is checked again by its own
// secure function; nothing here decides access.
export async function AccessBlock({
  client,
  orgId,
  viewerId,
  userId,
  returnTo,
  deletePerson,
  read = loadAccess(client, orgId, userId),
}: {
  client: SupabaseClient;
  orgId: string;
  viewerId: string;
  userId: string;
  returnTo?: string;
  /** «Eliminar persona», shown next to «Eliminar cuenta» in the unified ficha. */
  deletePerson?: React.ReactNode;
  read?: ReturnType<typeof loadAccess>;
}) {
  const [
    member,
    people,
    teams,
    areaRoles,
    special,
    pastor,
    grants,
    deletion,
    review,
  ] = await read;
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
  const { data: preview, error: previewError } = deletion;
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
  const status = member.data.status as string;
  const pending = status === "pending";
  // Refused by Admin without ever having had access: not a suspension.
  const rejectedAt =
    status === "suspended" ? (member.data.rejected_at as string | null) : null;
  const ret = returnTo ?? fichaPath(profile?.person_id ?? null, userId);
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
  // Approved and linked: the roles are edited in «Equipos», so this form only
  // carries them along. Pending, suspended or unlinked accounts keep the full
  // approval form.
  const unified = status === "approved" && Boolean(profile?.person_id);
  const accessForm = `access-${userId}`;
  const matches = profile?.person_id
    ? []
    : await peopleLike(client, orgId, profile, people.data ?? []);
  const personSelect = (
    <PersonLinkField
      // A saved link re-renders this page: start again from the stored value.
      key={profile?.person_id ?? ""}
      form={accessForm}
      people={(people.data ?? []).map((p) => ({
        id: p.id,
        name: `${p.first_name} ${p.last_name}`,
      }))}
      current={profile?.person_id ?? ""}
      matches={matches}
    />
  );
  return (
    <section className="panel personas-block" aria-label="Acceso">
      <h2>Acceso</h2>
      {!unified && (
        <p className="muted">
          <span
            className="st"
            data-tone={pending || status === "suspended" ? "neutral" : "ok"}
          >
            {!pending && status !== "suspended" && (
              <span aria-hidden="true">✓ </span>
            )}
            {pending
              ? "Por aprobar"
              : rejectedAt
                ? rejectedLabel(rejectedAt)
                : status === "suspended"
                  ? "Suspendido"
                  : "Con acceso"}
          </span>{" "}
          {profile?.email || "Correo no disponible"}
        </p>
      )}
      {!unified && profile?.phone && (
        <p className="muted">Teléfono: {profile.phone}</p>
      )}
      {status === "suspended" ? (
        <p className="muted">
          {rejectedAt
            ? "Para darle roles, primero aprobá la cuenta."
            : "Para cambiar sus roles, primero reaprobá el acceso."}
        </p>
      ) : (
        <KeepForm
          // The tick and the selects keep their own state: after a refused save
          // they would send the old choice with the new «expected» values.
          key={JSON.stringify([
            areaRoles.data,
            currentSpecial,
            Boolean(pastor.data),
          ])}
          id={accessForm}
          action={saveMemberAccess}
        >
          <input type="hidden" name="orgId" value={orgId} />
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
          <input
            type="hidden"
            name="expectedSpecial"
            value={currentSpecial ?? ""}
          />
          {!unified && personSelect}
          {unified ? (
            (areaRoles.data ?? [])
              .filter((r) => !archivedRoles.some((t) => t.id === r.team_id))
              .map((r) => (
                <input
                  key={r.team_id}
                  type="hidden"
                  name={`area:${r.team_id}`}
                  value={r.level}
                />
              ))
          ) : (
            <>
              <h3>Nivel en cada equipo</h3>
              <ul className="member-list">
                {activeTeams.map((t) => (
                  <li key={t.id}>
                    <RoleSelect
                      name={`area:${t.id}`}
                      label={t.name}
                      emptyLabel="Sin rol en este equipo"
                      defaultValue={levelOf(t.id)}
                      options={selectableLevels().map((l) => ({
                        value: l,
                        label: levelChoiceLabel(l),
                        description: describeRole(levelRoleKey(l, t.area_key)),
                      }))}
                    />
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
            </>
          )}
          {archivedRoles.map((t) => (
            <input
              key={t.id}
              type="hidden"
              name={`area:${t.id}`}
              value={t.level}
            />
          ))}
          {unified ? (
            <label className="check-row">
              <input
                type="checkbox"
                name="special"
                value="admin"
                defaultChecked={currentSpecial === "admin"}
              />
              Admin
            </label>
          ) : (
            <RoleSelect
              name="special"
              label="Rol especial"
              emptyLabel={specialRoleLabel(null)}
              defaultValue={currentSpecial ?? ""}
              options={assignableSpecialRoles.map((r) => ({
                value: r,
                label: specialRoleLabel(r),
                description: describeRole("admin"),
              }))}
            />
          )}
          <label className="check-row">
            <input
              type="checkbox"
              name="pastor"
              defaultChecked={Boolean(pastor.data)}
            />
            Pastor
          </label>
          <SubmitButton>
            {pending ? "Aprobar y guardar" : "Guardar acceso"}
          </SubmitButton>
        </KeepForm>
      )}
      {userId !== viewerId && status === "approved" && (
        <ConfirmForm
          action={suspendMember}
          confirm={{
            title: "¿Suspender el acceso?",
            description:
              "No va a poder entrar hasta que lo reapruebes. Sus puestos futuros quedan para revisar y se avisa a los Responsables.",
            confirmLabel: "Suspender acceso",
            destructive: true,
          }}
        >
          <input type="hidden" name="orgId" value={orgId} />
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="ret" value={ret} />
          <SubmitButton variant="outline">Suspender acceso</SubmitButton>
          <p className="muted">No borra la cuenta ni la persona.</p>
        </ConfirmForm>
      )}
      {status === "suspended" && (
        <form action={approveMember}>
          <input type="hidden" name="orgId" value={orgId} />
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="role" value="member" />
          <input type="hidden" name="ret" value={ret} />
          <SubmitButton className={rejectedAt ? "w-full" : undefined}>
            {rejectedAt ? "Aprobar la cuenta" : "Reaprobar acceso"}
          </SubmitButton>
          {!rejectedAt && (
            <p className="muted">No recupera puestos ya cubiertos.</p>
          )}
        </form>
      )}
      {/* A failed read only hides it: the account can be approved anyway. */}
      {status === "suspended" && Boolean(review.data?.length) && (
        <form action={dismissAccountReview}>
          <input type="hidden" name="orgId" value={orgId} />
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="ret" value={ret} />
          <SubmitButton
            variant="outline"
            className={rejectedAt ? "w-full" : undefined}
          >
            Dejarla como está
          </SubmitButton>
        </form>
      )}
      <details className="personas-advanced">
        <summary>Avanzado</summary>
        <h3>Permisos extra</h3>
        <p className="muted">Suman una acción sin cambiar el nivel.</p>
        <KeepForm action={grantPermission} className="permission-add">
          <input type="hidden" name="orgId" value={orgId} />
          <input type="hidden" name="userId" value={userId} />
          <input type="hidden" name="ret" value={ret} />
          <label className="field">
            Permiso
            <select name="permission">
              {PERMISSION_OPTIONS.map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            Dónde
            <select name="teamId">
              <option value="">Toda la organización</option>
              {activeTeams.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>
          <SubmitButton variant="outline">Agregar permiso</SubmitButton>
        </KeepForm>
        {(grants.data ?? []).map((g) => (
          <form
            key={g.id}
            action={revokePermission}
            className="permission-grant"
          >
            <input type="hidden" name="orgId" value={orgId} />
            <input type="hidden" name="grantId" value={g.id} />
            <input type="hidden" name="ret" value={ret} />
            <span>
              {permissionLabel(g.permission)} /{" "}
              {teams.data?.find((t) => t.id === g.team_id)?.name ||
                "Organización"}
            </span>
            {g.source === "area_role" ? (
              <span className="muted">Por su cargo</span>
            ) : (
              <SubmitButton variant="outline">Quitar</SubmitButton>
            )}
          </form>
        ))}
        {unified && (
          <>
            <h3>Cuenta vinculada</h3>
            <p className="muted">{profile?.email || "Correo no disponible"}</p>
            {personSelect}
            <button
              type="submit"
              form={accessForm}
              className="button button-outline"
            >
              Guardar vínculo
            </button>
          </>
        )}
        {userId !== viewerId && (
          <>
            <h3>Eliminar cuenta</h3>
            {previewFailed ? (
              <p role="alert" className="muted">
                No pudimos calcular qué cambia al eliminar esta cuenta. Recargá
                la página; por seguridad no se ofrece eliminar sin ver las
                consecuencias.
              </p>
            ) : (
              <>
                <p className="muted">
                  No se puede deshacer. El directorio y el historial se
                  conservan.
                  {effects.shared_account &&
                    " Solo sale de esta organización: su ingreso y su perfil no se tocan."}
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
                <KeepForm action={deleteMemberAccount}>
                  <input type="hidden" name="orgId" value={orgId} />
                  <input type="hidden" name="userId" value={userId} />
                  <label className="check-row">
                    <input type="checkbox" name="confirm" required />
                    Entiendo que es definitivo
                  </label>
                  <SubmitButton variant="danger">
                    Eliminar cuenta
                    {profile?.display_name ? ` de ${profile.display_name}` : ""}
                  </SubmitButton>
                </KeepForm>
              </>
            )}
          </>
        )}
        {deletePerson && (
          <>
            <h3>Eliminar persona del directorio</h3>
            <p className="muted">Quita sus datos del directorio.</p>
            {deletePerson}
          </>
        )}
      </details>
    </section>
  );
}
