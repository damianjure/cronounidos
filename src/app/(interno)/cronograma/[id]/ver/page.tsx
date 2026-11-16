import { ChevronLeft, MoreHorizontal } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { noteList } from "@/lib/team-notes";
import { loadAgenda } from "@/lib/agenda/server";
import { requireAccess } from "@/lib/auth";
import {
  ScopedAgenda,
  type ViewTasks,
} from "@/components/agenda/scoped-agenda";
import { ShareWhatsApp } from "@/components/agenda/share-whatsapp";
import { PrintButton, PrintSheet } from "@/components/agenda/print-sheet";
export const metadata = { title: "Vista del cronograma" };
const taskRow = z.object({
  task_id: z.uuid(),
  title: z.string(),
  required: z.boolean(),
  done: z.boolean(),
  responsible_name: z.string().nullable(),
  mine: z.boolean(),
  claimable: z.boolean(),
});
const taskMessages: Record<string, string> = {
  "tomada-ok": "Listo: te encargás de la tarea.",
  soltada: "Soltaste la tarea.",
  hecha: "Tarea terminada.",
  tomada: "Otra persona ya se encarga de esa tarea.",
  permiso: "No podés tomar esa tarea.",
  cerrada: "La reunión ya está cerrada.",
  guardar: "No se pudo guardar. Intentá de nuevo.",
};

export default async function Consultation({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tarea?: string }>;
}) {
  const { id } = await params;
  const { tarea } = await searchParams;
  if (!z.uuid().safeParse(id).success) notFound();
  const agenda = await loadAgenda(id);
  // While live runs, "En vivo" is the main action; a failed read keeps editing first.
  const access = await requireAccess();
  // CRONO-10: the three reads below do not depend on each other.
  const [live, tasksResult, notesResult] = await Promise.all([
    access.client
      ? access.client
          .from("meeting_live_state")
          .select("status")
          .eq("meeting_id", id)
          .maybeSingle()
      : null,
    access.client && agenda.viewer
      ? access.client.rpc("meeting_tasks_for_me", { p_meeting: id })
      : null,
    // Notas entre equipos vinculadas a esta reunión: la base ya decide quién las lee.
    access.client
      ? access.client.rpc("list_team_notes", { p_org: access.orgId })
      : null,
  ]);
  const running = live?.data?.status === "running";
  // V2 · etapa 6: tareas de la reunión para «Mi equipo» y «Mi programa». Las
  // filas ya vienen filtradas por la política de lectura de las tareas.
  let tasks: ViewTasks | undefined;
  if (tasksResult) {
    const result = tasksResult;
    const rows = z.array(taskRow).safeParse(result.data);
    if (result.error || !rows.success) {
      tasks = { failed: true, team: [], mine: [] };
    } else {
      const view = (t: z.infer<typeof taskRow>) => ({
        id: t.task_id,
        title: t.title,
        required: t.required,
        done: t.done,
        responsibleName: t.responsible_name?.trim() || null,
        mine: t.mine,
        claimable: t.claimable,
      });
      tasks = {
        failed: false,
        team: rows.data.map(view),
        mine: rows.data.filter((t) => t.mine).map(view),
      };
    }
  }
  const parsedNotes = noteList.safeParse(notesResult?.data ?? []);
  const meetingNotes = parsedNotes.success
    ? parsedNotes.data.filter((n) => n.meetingId === id && !n.archived)
    : [];
  const state =
    agenda.status === "cancelled"
      ? "Cancelada"
      : agenda.status === "finished"
        ? "Finalizada"
        : agenda.draft
          ? "Borrador · No publicado"
          : "Publicado";
  return (
    <>
      <Link className="back-link" href="/cronograma">
        <ChevronLeft size={18} aria-hidden="true" />
        Crono
      </Link>
      <div className="page-heading">
        <div>
          <h1>{agenda.title}</h1>
          <p className="muted">
            {agenda.date.split("-").reverse().join("/")} · {state} · Modo
            consulta
          </p>
        </div>
        <div className="editor-toolbar consult-actions">
          {/* Two main actions stay in sight; everything else lives in «···» so
              the schedule, not a stack of buttons, fills the phone screen. */}
          {(running || (!agenda.draft && agenda.status !== "cancelled")) && (
            <Link
              className={`button ${running ? "button-primary" : "button-outline"}`}
              href={`/en-vivo/${id}`}
            >
              {agenda.status === "finished" ? "Ver ejecución" : "En vivo"}
            </Link>
          )}
          {agenda.canEdit && (
            <Link
              className={`button ${running ? "button-outline" : "button-primary"}`}
              href={`/cronograma/${id}`}
            >
              Editar cronograma
            </Link>
          )}
          <details className="consult-share">
            <summary
              className="button button-outline consult-more"
              aria-label="Más acciones"
            >
              <MoreHorizontal size={20} aria-hidden="true" />
            </summary>
            <div className="consult-share-menu">
              {agenda.canEdit && (
                <Link
                  className="button button-outline"
                  href={`/cronograma/${id}/resumen`}
                >
                  Resumen
                </Link>
              )}
              {!agenda.canEdit && agenda.status !== "cancelled" && (
                <Link
                  className="button button-outline"
                  href={`/cronograma/${id}/observacion`}
                >
                  Enviar una observación
                </Link>
              )}
              {agenda.status === "finished" && (
                <Link
                  className="button button-outline"
                  href={`/cronograma/${id}/participacion`}
                >
                  Participación
                </Link>
              )}
              <PrintButton />
              {!agenda.draft && agenda.status === "published" && (
                <ShareWhatsApp
                  meetingId={id}
                  title={agenda.title}
                  date={agenda.date}
                />
              )}
              {agenda.canShare &&
                !agenda.draft &&
                agenda.status !== "cancelled" && (
                  <Link
                    className="button button-outline"
                    href={`/cronograma/${id}/compartir`}
                  >
                    Compartir programa
                  </Link>
                )}
            </div>
          </details>
        </div>
      </div>
      <PrintSheet
        title={agenda.title}
        date={agenda.date}
        blocks={agenda.blocks}
      />
      {agenda.hasDraft && (
        <p className="muted">
          Hay cambios sin publicar. Podés revisarlos desde Editar cronograma.
        </p>
      )}
      {tarea && taskMessages[tarea] && (
        <p
          className={`notice${["tomada", "permiso", "cerrada", "guardar"].includes(tarea) ? " error" : ""}`}
          role="status"
        >
          {taskMessages[tarea]}
        </p>
      )}
      <section className="panel">
        <h2>Cronograma</h2>
        <ScopedAgenda
          blocks={agenda.blocks}
          editHref={agenda.canEdit ? `/cronograma/${id}` : undefined}
          personalized={!!agenda.viewer}
          tasks={tasks}
          meetingId={id}
        />
      </section>
      {meetingNotes.length > 0 && (
        <section className="panel" aria-labelledby="meeting-notes-title">
          <h2 id="meeting-notes-title">Notas entre equipos</h2>
          <ul className="meeting-notes">
            {meetingNotes.map((n) => (
              <li key={n.id} className="note-box">
                <p className="note-to">
                  Nota de {n.author} para {n.teams.join(", ")}
                </p>
                <p>{n.body}</p>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
