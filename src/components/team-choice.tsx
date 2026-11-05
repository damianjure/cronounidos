import { requestTeams } from "@/app/completar-perfil/teams-action";
import { SubmitButton } from "@/components/submit-button";
import { serverClient } from "@/lib/supabase/server";
import { teamChoiceRows, type TeamInvitationInfo } from "@/lib/team-request";

const NOTICE: Record<string, string> = {
  enviado:
    "Listo: pedimos esos equipos. Quedan pendientes hasta que un administrador o el responsable de cada equipo los acepte.",
  error: "No se pudo enviar el pedido. Intentá nuevamente.",
};

// «Tus equipos»: shown only to a person with a live invitation. Choosing a team
// is a request, not a permission.
export async function TeamChoice({ notice }: { notice?: string }) {
  const client = await serverClient();
  const { data } = await client.rpc("my_team_invitation");
  const info = data as TeamInvitationInfo | null;
  if (!info || info.teams.length === 0) return null;
  const rows = teamChoiceRows(info);
  return (
    <section aria-labelledby="team-choice-title" className="stack">
      <h2 id="team-choice-title">Tus equipos</h2>
      <p className="muted">
        Marcá los equipos en los que participás. Es un pedido: no da acceso
        hasta que un administrador o el responsable de ese equipo lo acepte.
      </p>
      {notice && NOTICE[notice] && (
        <p role={notice === "error" ? "alert" : "status"}>{NOTICE[notice]}</p>
      )}
      <form action={requestTeams}>
        {rows.map((row) => (
          <label className="check" key={row.id}>
            <input
              type="checkbox"
              name="team"
              value={row.id}
              defaultChecked={row.state === "checked"}
              disabled={row.state === "member"}
            />
            <span>
              {row.name}
              {row.state === "member" && " · ya participás"}
              {row.offered && row.state !== "member" && " · te lo propusieron"}
            </span>
          </label>
        ))}
        <SubmitButton pendingText="Enviando…">Pedir estos equipos</SubmitButton>
      </form>
    </section>
  );
}
