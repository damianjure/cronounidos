import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { dateLabel } from "@/lib/date-label";
import { EmptyState } from "@/components/empty-state";
import { repertoireView, songCountLabel } from "@/lib/music/repertoire";
import { argentinaDate } from "@/lib/schedule-list";

// Entry point: upcoming meetings, each with the repertoire and the Material tab.
// Each destination checks the caller's role itself.
export const metadata = { title: "Repertorio y material" };

export default async function Repertoire() {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const today = argentinaDate();
  const found = await a.client
    .from("meetings")
    .select("id,title,date")
    .is("parent_meeting_id", null)
    .gte("date", today)
    .neq("status", "cancelled")
    .order("date")
    .limit(12);
  if (found.error) throw new Error("No se pudieron cargar las reuniones.");
  // Each call checks the caller's role itself; a refusal just leaves no count.
  const counts = new Map<string, string | null>(
    await Promise.all(
      (found.data ?? []).map(async (m) => {
        const view = await a.client.rpc("get_repertoire", { p_meeting: m.id });
        const parsed = view.error ? null : repertoireView.safeParse(view.data);
        return [
          m.id,
          songCountLabel(parsed?.success ? parsed.data : null),
        ] as const;
      }),
    ),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Repertorio y material</h1>
          <p className="muted">
            Música prepara y comparte el repertorio; Multimedia recibe la
            canción y la letra por bloque.
          </p>
        </div>
      </div>
      <ul
        className="stack"
        style={{ listStyle: "none", padding: 0, margin: 0 }}
      >
        {(found.data ?? []).map((m) => (
          <li className="panel" key={m.id}>
            <h2>{m.title}</h2>
            <p className="muted">
              {dateLabel(m.date)}
              {counts.get(m.id) ? ` · ${counts.get(m.id)}` : ""}
            </p>
            <nav className="page-links" aria-label={`Contenido de ${m.title}`}>
              <Link href={`/repertorio/${m.id}`}>Repertorio</Link>
              <Link href={`/material/${m.id}`}>Material de Multimedia</Link>
            </nav>
          </li>
        ))}
      </ul>
      {!found.data?.length && (
        <EmptyState
          title="No hay reuniones próximas"
          hint="Cuando haya una, vas a poder armar su repertorio."
        />
      )}
    </>
  );
}
