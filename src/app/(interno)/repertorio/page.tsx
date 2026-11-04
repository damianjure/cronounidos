import Link from "next/link";
import { requireAccess } from "@/lib/auth";
import { dateLabel } from "@/lib/date-label";

// Entry point: upcoming meetings, each with the repertoire and the Material tab.
// Each destination checks the caller's role itself.
export const metadata = { title: "Repertorio y material" };

export default async function Repertoire() {
  const a = await requireAccess();
  if (a.state !== "approved") return null;
  const today = new Date().toISOString().slice(0, 10);
  const found = await a.client
    .from("meetings")
    .select("id,title,date")
    .gte("date", today)
    .neq("status", "cancelled")
    .order("date")
    .limit(12);
  if (found.error) throw new Error("No se pudieron cargar las reuniones.");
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
      <ul className="member-list">
        {(found.data ?? []).map((m) => (
          <li className="panel" key={m.id}>
            <h2>{m.title}</h2>
            <p className="muted">{dateLabel(m.date)}</p>
            <nav className="page-links" aria-label={`Contenido de ${m.title}`}>
              <Link href={`/repertorio/${m.id}`}>Repertorio</Link>
              <Link href={`/material/${m.id}`}>Material de Multimedia</Link>
            </nav>
          </li>
        ))}
      </ul>
      {!found.data?.length && (
        <p className="empty">No hay reuniones próximas para mostrar.</p>
      )}
    </>
  );
}
