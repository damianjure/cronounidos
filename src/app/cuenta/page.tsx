import { redirect } from "next/navigation";
import { DisplayModeSelect } from "@/components/display-mode";
import { InstallApp } from "@/components/install-app";
import { ChangePasswordForm } from "@/components/change-password-form";
import { LogoutForm } from "@/components/logout-form";
import { ProfileForm } from "@/components/profile-form";
import { SubmitButton } from "@/components/submit-button";
import { TeamChoice } from "@/components/team-choice";
import { ThemeSelect } from "@/components/theme-select";
import { accessContext } from "@/lib/auth";
import { googlePictureUrl } from "@/lib/avatar";
import { hasPassword, signedInRecently } from "@/lib/password-account";
import { profilePrefill } from "@/lib/profile";
import { avatarUrls } from "@/lib/profile-photo";
import { serverClient } from "@/lib/supabase/server";
import { accountTeamsSummary } from "@/lib/account-teams";
import { savePrimaryFunction, saveReminderHour } from "./actions";
import { fetchMyTeamNames } from "./my-teams";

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
  if (access.state === "unconfigured" || access.state === "anonymous")
    redirect("/ingresar");
  // Before approval the first-time screen is still «Completá tus datos».
  if (access.state !== "approved") redirect("/completar-perfil");
  const client = await serverClient();
  const { data } = await client
    .from("profiles")
    .select(
      "display_name,first_name,last_name,phone,birth_date,avatar_path,profile_completed_at,person_id",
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

  const withPassword = hasPassword(access.user);
  const needsFreshGoogle = !withPassword && !signedInRecently(access.user);
  const name =
    [data.first_name, data.last_name].filter(Boolean).join(" ") ||
    data.display_name ||
    "";

  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Mi cuenta</h1>
          {name && <p>{name}</p>}
          {access.user.email && <p className="muted">{access.user.email}</p>}
        </div>
      </div>

      <section className="panel" aria-labelledby="account-data">
        <h2 id="account-data">Mis datos</h2>
        {params.ok === "datos" && (
          <p role="status" className="notice">
            Datos guardados.
          </p>
        )}
        <ProfileForm
          email={null}
          prefill={profilePrefill(data, provider)}
          provider={provider}
          avatarUrl={photo ?? null}
          googlePhoto={!data.avatar_path && !!googlePictureUrl(access.user)}
          returnTo="cuenta"
        />
      </section>

      <section className="panel" aria-labelledby="account-teams">
        <h2 id="account-teams">Equipos y función</h2>
        {params.ok === "funcion" && (
          <p role="status" className="notice">
            Función principal guardada.
          </p>
        )}
        {params.error === "funcion" && (
          <p role="alert" className="notice error">
            No se pudo guardar la función principal. Probá de nuevo.
          </p>
        )}
        {summary.none && (
          <p className="muted">Todavía no estás en ningún equipo.</p>
        )}
        {summary.withoutFunction.length > 0 && (
          <p className="muted">
            También participás en {summary.withoutFunction.join(", ")}.
          </p>
        )}
        {teamIds.map((teamId) => {
          const own = rows.filter((r) => r.team_id === teamId);
          return (
            <form
              key={teamId}
              action={savePrimaryFunction}
              className="settings-row"
            >
              <input type="hidden" name="team" value={teamId} />
              <input type="hidden" name="person" value={own[0].person_id} />
              <label>
                {own[0].team_name}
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
        {teamIds.length > 0 && (
          <p className="muted">
            Al decir que estás disponible para una reunión, se te asigna al
            puesto de tu función principal si ya existe.
          </p>
        )}
        <TeamChoice notice={params.equipos} />
      </section>

      <section className="panel" aria-labelledby="account-access">
        <h2 id="account-access">Entrar a la aplicación</h2>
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
      </section>

      <section className="panel" aria-labelledby="account-notices">
        <h2 id="account-notices">Avisos y recordatorios</h2>
        {params.ok === "hora" && (
          <p role="status" className="notice">
            Hora guardada.
          </p>
        )}
        {params.error === "hora" && (
          <p role="alert" className="notice error">
            No se pudo guardar la hora. Probá de nuevo.
          </p>
        )}
        <form action={saveReminderHour} className="settings-row">
          <label>
            Recordarme tareas el día anterior a las
            <select name="hour" defaultValue={String(reminderHour)}>
              {Array.from({ length: 24 }, (_, h) => (
                <option key={h} value={h}>
                  {String(h).padStart(2, "0")}:00
                </option>
              ))}
            </select>
          </label>
          <SubmitButton variant="outline">Guardar</SubmitButton>
        </form>
      </section>

      <section className="panel" aria-labelledby="account-device">
        <h2 id="account-device">Este dispositivo</h2>
        <div className="settings-row">
          <h3>Tema</h3>
          <ThemeSelect />
        </div>
        <DisplayModeSelect />
        <InstallApp />
      </section>

      <LogoutForm>
        <SubmitButton variant="outline" pendingText="Cerrando…">
          Cerrar sesión
        </SubmitButton>
      </LogoutForm>
    </>
  );
}
