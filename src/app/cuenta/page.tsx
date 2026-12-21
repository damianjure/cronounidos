import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { PATH_HEADER, signInUrl } from "@/lib/session-expired";
import { DisplayModeSelect } from "@/components/display-mode";
import { InstallApp } from "@/components/install-app";
import { ChangePasswordForm } from "@/components/change-password-form";
import { LogoutForm } from "@/components/logout-form";
import { ProfileForm } from "@/components/profile-form";
import { SubmitButton } from "@/components/submit-button";
import { TeamChoice } from "@/components/team-choice";
import { ThemeSelect } from "@/components/theme-select";
import { AccountSheet, OpenSheetButton } from "@/components/account-sheet";
import { Avatar } from "@/components/avatar";
import { Bell, KeyRound, Music2, Smartphone, UserRound } from "lucide-react";
import { accessContext, enforceProfileGate } from "@/lib/auth";
import { googlePictureUrl, initials } from "@/lib/avatar";
import { hasPassword, signedInRecently } from "@/lib/password-account";
import { profilePrefill } from "@/lib/profile";
import { avatarUrls } from "@/lib/profile-photo";
import { serverClient } from "@/lib/supabase/server";
import { accountTeamsSummary } from "@/lib/account-teams";
import { levelLabel } from "@/lib/invitation-offers";
import { loadNavContext } from "@/lib/nav-context";
import { savePrimaryFunction, saveReminderHour } from "./actions";
import { fetchMyTeamNames } from "./my-teams";
import { permissionAsker } from "@/lib/permission-rpc";

// Session-dependent page: never freeze the unconfigured build state.
export const dynamic = "force-dynamic";

export const metadata = { title: "Mi cuenta" };

type MyFunction = {
  team_id: string;
  team_name: string;
  role_id: string;
  role_name: string;
  is_primary: boolean;
  person_id: string;
};

export default async function Account({
  searchParams,
}: {
  searchParams?: Promise<Record<string, string | undefined>>;
}) {
  const params = (await searchParams) ?? {};
  const access = await accessContext();
  if (access.state === "anonymous") {
    let target = "/ingresar";
    try {
      target = signInUrl((await headers()).get(PATH_HEADER), false);
    } catch {
      // Outside a request, keep the plain sign-in redirect.
    }
    redirect(target);
  }
  if (access.state === "unconfigured") redirect("/ingresar");
  // Before approval the first-time screen is still «Completá tus datos».
  // A suspended account has nothing to complete: /pendiente explains it and
  // lets the person sign out.
  if (access.state === "pending" && access.membership === "suspended")
    redirect("/pendiente");
  if (access.state !== "approved") redirect("/completar-perfil");
  // An approved account still without its data finishes «Completá tus datos» first.
  await enforceProfileGate(access);
  const client = await serverClient();
  const { data } = await client
    .from("profiles")
    .select(
      "display_name,first_name,last_name,phone,birth_date,avatar_path,photo_shared,profile_completed_at,person_id",
    )
    .eq("user_id", access.user.id)
    .maybeSingle();
  // Read failed or the migration is not applied yet: do not trap the person.
  if (!data) redirect("/inicio");
  const provider =
    access.user.app_metadata?.provider === "google" ? "google" : "email";
  const photo = (await avatarUrls(client, [data.avatar_path])).get(
    data.avatar_path ?? "",
  );

  // The two lookups below degrade to «nothing to show», never to an error page.
  const hourResult = await access.client.rpc("my_task_reminder_hour");
  const reminderHour =
    hourResult.error || typeof hourResult.data !== "number"
      ? 17
      : hourResult.data;
  const fnResult = await access.client.rpc("my_team_functions");
  const rows: MyFunction[] =
    !fnResult.error && Array.isArray(fnResult.data) ? fnResult.data : [];
  const teamIds = [...new Set(rows.map((r) => r.team_id))];
  const summary = accountTeamsSummary({
    withFunction: rows.map((r) => r.team_name),
    member: await fetchMyTeamNames(client, data.person_id),
  });

  // Without it the cards just do not say the level.
  const nav = await loadNavContext(
    access.client,
    undefined,
    access.user.id,
    permissionAsker(access.client),
  )
    .then((context) => context?.areas ?? [])
    .catch(() => []);
  const levelOf = (team: string) =>
    levelLabel(
      nav.find((area) => area.name === team)?.level === "responsible"
        ? "responsible"
        : "collaborator",
    );

  const withPassword = hasPassword(access.user);
  const needsFreshGoogle = !withPassword && !signedInRecently(access.user);
  const name =
    [data.first_name, data.last_name].filter(Boolean).join(" ") ||
    data.display_name ||
    "";

  const primary = rows
    .filter((r) => r.is_primary)
    .map((r) => `${r.team_name} · ${r.role_name}`);
  const teamsSummary = summary.none
    ? "Todavía no estás en ningún equipo"
    : primary.length
      ? primary.join(" · ")
      : [...new Set(rows.map((r) => r.team_name))].join(" · ") ||
        summary.withoutFunction.join(" · ");
  const flash: [boolean, string, "status" | "alert"][] = [
    [params.ok === "datos", "Datos guardados.", "status"],
    [params.ok === "funcion", "Función principal guardada.", "status"],
    [
      params.error === "funcion",
      "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
      "alert",
    ],
    [params.ok === "hora", "Hora guardada.", "status"],
    [
      params.error === "hora",
      "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
      "alert",
    ],
  ];

  return (
    <>
      <div className="page-heading">
        <h1>Mi cuenta</h1>
      </div>

      {/* The sheets close on save, so each result is told here, on the cover. */}
      {flash.map(
        ([show, text, role]) =>
          show && (
            <p
              key={text}
              role={role}
              className={role === "alert" ? "notice error" : "notice"}
            >
              {text}
            </p>
          ),
      )}

      <section className="account-cover" aria-label="Tu perfil">
        <Avatar
          url={photo ?? null}
          initials={initials(
            data.first_name ?? "",
            data.last_name ?? "",
            data.display_name ?? "",
          )}
          size="lg"
        />
        <div className="account-cover-text">
          {name && <strong>{name}</strong>}
          {access.user.email && (
            <small>
              {access.user.email.split("@")[0]}
              <wbr />@{access.user.email.split("@")[1]}
            </small>
          )}
          <OpenSheetButton target="sheet-account-data" className="link-action">
            Cambiar foto
          </OpenSheetButton>
        </div>
      </section>

      <ul className="tap-list" aria-label="Tu cuenta">
        <AccountSheet
          id="account-data"
          title="Mis datos"
          summary="Nombre, teléfono, cumpleaños"
          icon={<UserRound size={18} aria-hidden="true" />}
        >
          <ProfileForm
            email={null}
            prefill={profilePrefill(data, provider)}
            provider={provider}
            avatarUrl={photo ?? null}
            googlePhoto={!data.avatar_path && !!googlePictureUrl(access.user)}
            photoShared={data.photo_shared === true}
            returnTo="cuenta"
          />
        </AccountSheet>

        <AccountSheet
          id="account-teams"
          title="Equipos y función"
          summary={teamsSummary}
          icon={<Music2 size={18} aria-hidden="true" />}
        >
          {summary.none && (
            <p className="muted">Todavía no estás en ningún equipo.</p>
          )}
          {teamIds.map((teamId) => {
            const own = rows.filter((r) => r.team_id === teamId);
            return (
              <form
                key={teamId}
                action={savePrimaryFunction}
                className="account-card"
              >
                <input type="hidden" name="team" value={teamId} />
                <input type="hidden" name="person" value={own[0].person_id} />
                <p className="account-card-head">
                  <strong>{own[0].team_name}</strong>
                  <span className="pill">{levelOf(own[0].team_name)}</span>
                </p>
                <label className="field">
                  <span className="field-label">Función principal</span>
                  <select
                    name="role"
                    defaultValue={own.find((r) => r.is_primary)?.role_id ?? ""}
                  >
                    <option value="">Sin función principal</option>
                    {own.map((r) => (
                      <option key={r.role_id} value={r.role_id}>
                        {r.role_name}
                      </option>
                    ))}
                  </select>
                </label>
                <SubmitButton variant="outline">Guardar</SubmitButton>
              </form>
            );
          })}
          {summary.withoutFunction.map((team) => (
            <div key={team} className="account-card">
              <p className="account-card-head">
                <strong>{team}</strong>
                <span className="pill">{levelOf(team)}</span>
              </p>
              <p className="muted">Todavía no tenés funciones cargadas.</p>
            </div>
          ))}
          {teamIds.length > 0 && (
            <p className="muted">
              Al decir que estás disponible para una reunión, se te asigna al
              puesto de tu función principal si ya existe.
            </p>
          )}
          <TeamChoice notice={params.equipos} />
        </AccountSheet>

        <AccountSheet
          id="account-access"
          title="Entrar a la aplicación"
          summary={withPassword ? "Correo y contraseña" : "Google"}
          icon={<KeyRound size={18} aria-hidden="true" />}
        >
          <div className="settings-row">
            <div>
              <h3>Contraseña</h3>
              <p className="muted">
                {withPassword
                  ? "Entrás con tu correo y contraseña."
                  : "Hoy entrás con Google."}
              </p>
            </div>
          </div>
          <details className="account-details">
            <summary>
              {withPassword ? "Cambiar contraseña" : "Agregar contraseña"}
            </summary>
            {needsFreshGoogle ? (
              <>
                <p role="status" className="form-message">
                  Por seguridad, para agregar una contraseña tenés que haber
                  entrado con Google hace pocos minutos. Cerrá sesión, volvé a
                  entrar con Google y probá de nuevo.
                </p>
                <LogoutForm>
                  <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
                </LogoutForm>
              </>
            ) : (
              <>
                <p className="muted">
                  {withPassword
                    ? "Al cambiarla cerramos tus sesiones abiertas en otros dispositivos. La de este queda abierta."
                    : "Podés entrar también con tu correo. Seguís pudiendo usar Google."}
                </p>
                <ChangePasswordForm withPassword={withPassword} />
              </>
            )}
          </details>
        </AccountSheet>

        <AccountSheet
          id="account-notices"
          title="Notificaciones"
          summary={`Tareas el día anterior a las ${String(reminderHour).padStart(2, "0")}:00`}
          icon={<Bell size={18} aria-hidden="true" />}
        >
          <form action={saveReminderHour} className="account-reminder">
            <label className="account-card">
              <span>
                <strong>Recordatorio de tareas</strong>
                <small>El día anterior</small>
              </span>
              <select
                name="hour"
                aria-label="Recordarme tareas el día anterior a las"
                defaultValue={String(reminderHour)}
              >
                {Array.from({ length: 24 }, (_, h) => (
                  <option key={h} value={h}>
                    {String(h).padStart(2, "0")}:00
                  </option>
                ))}
              </select>
            </label>
            <SubmitButton>Guardar</SubmitButton>
          </form>
        </AccountSheet>

        <AccountSheet
          id="account-device"
          title="Este dispositivo"
          summary="Tema, pantalla e instalación"
          icon={<Smartphone size={18} aria-hidden="true" />}
        >
          <div className="settings-row">
            <h3>Tema</h3>
            <ThemeSelect />
          </div>
          <DisplayModeSelect />
          <InstallApp />
        </AccountSheet>
      </ul>

      <LogoutForm className="more-signout">
        <SubmitButton
          variant="ghost"
          className="more-signout-button"
          pendingText="Cerrando…"
        >
          Cerrar sesión
        </SubmitButton>
      </LogoutForm>
    </>
  );
}
