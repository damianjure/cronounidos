import Link from "next/link";
import { dateLabel } from "@/lib/date-label";
import { listFilters } from "@/lib/schedule-list";
import { SubmitButton } from "@/components/submit-button";
import { Button } from "@/components/ui/button";
import { requireAccess } from "@/lib/auth";
import { signOut } from "@/app/auth/actions";
export default async function Dashboard() {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const [notifications, edit, admin, upcoming] = await Promise.all([
    access.client
      .from("personal_notifications")
      .select("id", { count: "exact", head: true })
      .is("read_at", null),
    access.client.rpc("can_edit_meetings", { p_org: access.orgId }),
    access.client.rpc("has_permission", {
      p_org: access.orgId,
      p_permission: "administer",
      p_team: null,
    }),
    access.client
      .from("meeting_list")
      .select("id,title,date,status")
      .eq("org_id", access.orgId)
      .gte("date", listFilters({}).today)
      .in("status", ["draft", "published"])
      .order("date")
      .order("id")
      .limit(3),
  ]);
  if (notifications.error || edit.error || admin.error || upcoming.error)
    throw new Error("No se pudo cargar tu inicio. Intentá nuevamente.");
  const count = notifications.count ?? 0;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Inicio del equipo</h1>
          <p className="muted">
            El cronograma y tus equipos, en un mismo lugar.
          </p>
        </div>
        <form action={signOut}>
          <SubmitButton variant="outline">Cerrar sesión</SubmitButton>
        </form>
      </div>
      {count > 0 && (
        <p className="notice" role="status">
          <Link href="/feedback">
            Tenés {count} solicitud{count === 1 ? "" : "es"} de feedback
            pendiente{count === 1 ? "" : "s"}. Responder feedback
          </Link>
        </p>
      )}
      <section className="panel" aria-labelledby="upcoming-title">
        <h2 id="upcoming-title">Próximos encuentros</h2>
        {upcoming.data?.length ? (
          <ul className="member-list">
            {upcoming.data.map((meeting) => (
              <li key={meeting.id}>
                <Link href={`/cronograma/${meeting.id}/ver`}>
                  {meeting.title}
                </Link>
                <p className="muted">
                  <time dateTime={meeting.date}>{dateLabel(meeting.date)}</time>{" "}
                  · {meeting.status === "draft" ? "Borrador" : "Publicado"}
                </p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">
            No hay próximos encuentros disponibles con tus permisos.
          </p>
        )}
      </section>
      <section className="panel" aria-labelledby="next-step-title">
        <h2 id="next-step-title">Tu próximo paso</h2>
        <p className="muted">
          {edit.data
            ? "Prepará el próximo encuentro y publicá el cronograma cuando esté listo."
            : "Consultá el cronograma y las asignaciones que tenés habilitadas."}
        </p>
        <p>
          <Button asChild>
            <Link href={edit.data ? "/cronograma/nueva" : "/cronograma"}>
              {edit.data ? "Preparar una reunión" : "Ver cronograma"}
            </Link>
          </Button>
        </p>
        <p className="footer-note">{access.user.email}</p>
        <div className="auth-links">
          {edit.data && <Link href="/cronograma">Ver cronograma</Link>}
          <Link href="/personas">Personas y equipos</Link>
          <Link href="/confirmaciones">Confirmaciones</Link>
          <Link href="/feedback">Mi feedback</Link>
          {admin.data && (
            <Link href="/administracion">Administrar accesos</Link>
          )}
        </div>
      </section>
    </>
  );
}
