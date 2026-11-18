import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
export const metadata = { title: "Resumen de la reunión" };

const summary = z.object({
  meetingId: z.uuid(),
  title: z.string(),
  date: z.string(),
  status: z.string(),
  positions: z.object({
    total: z.number(),
    unassigned: z.number(),
    pending: z.number(),
    confirmed: z.number(),
    criticalUnassigned: z.number(),
  }),
  tasks: z.object({
    total: z.number(),
    required: z.number(),
    requiredDone: z.number(),
    unclaimed: z.number(),
  }),
  attention: z.array(
    z.object({
      kind: z.enum(["critical", "required", "task"]),
      label: z.string(),
    }),
  ),
  live: z.string().nullable(),
  closedBy: z.string().nullable().default(null),
});
const KIND = { critical: "Crítico", required: "Requerido", task: "Tarea" };
const STATUS: Record<string, string> = {
  draft: "Borrador",
  published: "Publicado",
  finished: "Finalizada",
  cancelled: "Cancelada",
};

export default async function MeetingSummary({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  if (!z.uuid().safeParse(id).success) notFound();
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const result = await access.client.rpc("meeting_summary", { p_meeting: id });
  if (result.error?.message.includes("Forbidden")) notFound();
  const parsed = summary.safeParse(result.data);
  if (result.error || !parsed.success)
    return (
      <>
        <h1>Resumen de la reunión</h1>
        <p className="notice error" role="alert">
          No se pudo cargar el resumen.{" "}
          <Link href={`/cronograma/${id}/resumen`}>Reintentar</Link>
        </p>
      </>
    );
  const s = parsed.data;
  // E17 T11: pendiente que no impide publicar. Si la lectura falla, no se muestra.
  const leadResult = await access.client.rpc("participation_leads", {
    p_meeting: id,
  });
  // R-10: a finished or cancelled meeting has nothing left to decide.
  const over = s.status === "finished" || s.status === "cancelled";
  const missingLeads = (
    Array.isArray(leadResult.data) && !over
      ? (leadResult.data as { teamName: string; chosen: boolean }[])
      : []
  )
    .filter((l) => !l.chosen)
    .map((l) => l.teamName);
  return (
    <>
      <Link className="back-link" href="/cronograma">
        <ChevronLeft size={18} aria-hidden="true" />
        Crono
      </Link>
      <div className="page-heading">
        <div>
          <h1>{s.title}</h1>
          <p className="muted">
            {s.date.split("-").reverse().join("/")} ·{" "}
            {STATUS[s.status] ?? s.status}
          </p>
        </div>
      </div>
      <MeetingNav id={id} moment="cierre" />
      <section className="panel" aria-labelledby="attention-title">
        <h2 id="attention-title">Necesitan atención</h2>
        {!over && (s.attention.length || missingLeads.length) ? (
          <ul className="member-list">
            {s.attention.map((a) => (
              <li key={`${a.kind}-${a.label}`} className="home-assignment">
                <div>
                  <span className="pill">{KIND[a.kind]}</span> {a.label}
                </div>
              </li>
            ))}
            {missingLeads.map((team) => (
              <li key={`lead-${team}`} className="home-assignment">
                <div>
                  <span className="pill">Pendiente</span> Falta elegir
                  responsable · {team}
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="muted">Nada pendiente en esta reunión.</p>
        )}
      </section>
      <section
        className="panel"
        aria-labelledby="program-title"
        style={{ marginTop: 20 }}
      >
        <h2 id="program-title">Programa</h2>
        <p>
          <Link
            className="button button-outline"
            href={`/cronograma/${id}/ver`}
          >
            Ver cronograma
          </Link>{" "}
          {!over && (
            <Link className="button button-outline" href={`/cronograma/${id}`}>
              Editar
            </Link>
          )}
        </p>
      </section>
      <section
        className="panel"
        aria-labelledby="positions-title"
        style={{ marginTop: 20 }}
      >
        <h2 id="positions-title">Puestos</h2>
        <p>
          Sin asignar {s.positions.unassigned} · Por confirmar{" "}
          {s.positions.pending} · Confirmados {s.positions.confirmed} de{" "}
          {s.positions.total}
        </p>
        <Link
          className="button button-outline"
          href={`/cronograma/${id}/puestos`}
        >
          Ver puestos
        </Link>
      </section>
      <section
        className="panel"
        aria-labelledby="tasks-title"
        style={{ marginTop: 20 }}
      >
        <h2 id="tasks-title">Tareas</h2>
        <p>
          Necesarias hechas {s.tasks.requiredDone} de {s.tasks.required} · Sin
          encargado {s.tasks.unclaimed}
        </p>
      </section>
      <section
        className="panel"
        aria-labelledby="live-title"
        style={{ marginTop: 20 }}
      >
        <h2 id="live-title">Vivo</h2>
        <p>
          {s.live === "running"
            ? "En vivo ahora."
            : s.live === "finished"
              ? `Reunión terminada${s.closedBy ? `. Cerró ${s.closedBy}` : ""}.`
              : s.live === "interrupted"
                ? "El vivo quedó interrumpido: hay que retomarlo desde en vivo."
                : "Todavía no empezó."}{" "}
          <Link href={`/en-vivo/${id}`}>Abrir en vivo</Link>
        </p>
      </section>
    </>
  );
}
