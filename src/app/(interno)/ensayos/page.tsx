import { EmptyState } from "@/components/empty-state";
import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { dateLabel } from "@/lib/date-label";
import { privacyLine } from "@/lib/rehearsal";
import { argentinaDate } from "@/lib/schedule-list";
export const metadata = { title: "Ensayos" };

export default async function Rehearsals() {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const [meetings, mine] = await Promise.all([
    access.client
      .from("meetings")
      .select("id,title,date,start_local_time,status,owner_team_id")
      .not("owner_team_id", "is", null)
      .neq("status", "cancelled")
      .gte("date", argentinaDate())
      .order("date")
      .order("start_local_time"),
    access.client
      .from("area_roles")
      .select("team_id,teams(name)")
      .eq("user_id", access.user.id)
      .eq("level", "responsible"),
  ]);
  if (meetings.error) throw new Error("No se pudieron consultar los ensayos.");
  const teams = new Map<string, string>();
  for (const r of (meetings.data ?? []) as { owner_team_id: string }[])
    teams.set(r.owner_team_id, "");
  const names = await access.client
    .from("teams")
    .select("id,name")
    .in("id", [...teams.keys()]);
  const byId = new Map(
    (names.data ?? []).map((t: { id: string; name: string }) => [t.id, t.name]),
  );
  const canCreate = (mine.data ?? []).length > 0;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Ensayos</h1>
          <p className="muted">Reuniones privadas de un equipo.</p>
        </div>
        {canCreate ? (
          <Link className="button button-primary" href="/ensayos/nuevo">
            Nuevo ensayo
          </Link>
        ) : null}
      </div>
      <section className="panel">
        {(meetings.data ?? []).length === 0 ? (
          <EmptyState
            title="Todavía no hay ensayos"
            hint={
              canCreate
                ? "Un ensayo es una reunión privada de tu equipo."
                : "Cuando tu responsable de equipo cree uno, lo vas a ver acá."
            }
          />
        ) : (
          <ul className="member-list">
            {(
              meetings.data as {
                id: string;
                title: string;
                date: string;
                start_local_time: string;
                status: string;
                owner_team_id: string;
              }[]
            ).map((m) => (
              <li key={m.id}>
                <div className="item-head">
                  <Link href={`/ensayos/${m.id}`}>
                    <strong>{m.title}</strong>
                  </Link>
                  {m.status === "draft" ? (
                    <span className="pill" data-tone="pending">
                      Borrador
                    </span>
                  ) : null}
                </div>
                <div className="muted meta-line">
                  {dateLabel(m.date)} · {m.start_local_time.slice(0, 5)}
                </div>
                <div className="muted meta-line">
                  {privacyLine(byId.get(m.owner_team_id) ?? "su equipo")}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}
