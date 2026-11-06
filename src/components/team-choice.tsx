import { TeamRequestForm } from "@/components/team-request-form";
import { serverClient } from "@/lib/supabase/server";
import { teamChoiceRows, type TeamInvitationInfo } from "@/lib/team-request";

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
      <TeamRequestForm rows={rows} notice={notice} />
    </section>
  );
}
