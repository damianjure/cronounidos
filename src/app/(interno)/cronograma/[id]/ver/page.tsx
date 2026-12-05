import { EllipsisVertical } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { noteList } from "@/lib/team-notes";
import { loadAgenda } from "@/lib/agenda/server";
import { originQuery } from "@/lib/back-to";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { canShareProgram, loadMeetingNav } from "@/lib/meeting-nav";
import { meetingOrigin } from "@/lib/meeting-origin";
import { requireAccess } from "@/lib/auth";
import {
  ScopedAgenda,
  type ViewTasks,
} from "@/components/agenda/scoped-agenda";
import { ShareWhatsApp } from "@/components/agenda/share-whatsapp";
import { ProgramaTeamContent } from "@/components/meeting/programa-team-content";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { loadRehearsalInfo } from "@/lib/rehearsal-meeting";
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
  searchParams: Promise<{ tarea?: string; volver?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const { tarea } = query;
  if (!z.uuid().safeParse(id).success) notFound();
  const volver = await meetingOrigin(id, query.volver);
  const origin = originQuery(volver);
  const agenda = await loadAgenda(id);
  const access = await requireAccess();
  // CRONO-10: the two reads below do not depend on each other.
  const [tasksResult, notesResult] = await Promise.all([
    access.client && agenda.viewer
      ? access.client.rpc("meeting_tasks_for_me", { p_meeting: id })
      : null,
    // Notas entre equipos vinculadas a esta reunión: la base ya decide quién las lee.
    access.client
      ? access.client.rpc("list_team_notes", { p_org: access.orgId })
      : null,
  ]);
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
  // Plan 4.3 (DECISIONS 25/11/2026): un ensayo se abre como cualquier reunión y
  // lleva la etiqueta «Reunión · <equipo>». El Responsable del equipo lo edita
  // desde acá (modo simple); el resto lo ve como agenda publicada.
  const rehearsal = await loadRehearsalInfo(id).catch(() => null);
  const navRead = await loadMeetingNav(id);
  const canShare = navRead.kind === "loaded" && canShareProgram(navRead.data);
  const state =
    agenda.status === "cancelled"
      ? "Cancelada"
      : agenda.status === "finished"
        ? "Finalizada"
        : agenda.draft
          ? "Borrador"
          : "Publicada";
  return (
    <>
      <MeetingBack id={id} volver={volver} date={agenda.date} />
      <div className="page-heading">
        <div>
          <h1>{agenda.title}</h1>
          {rehearsal && <p className="rehearsal-private">{rehearsal.label}</p>}
          <p className="muted">
            {agenda.date.slice(8, 10)}/{agenda.date.slice(5, 7)} · {state}
          </p>
        </div>
        <div className="editor-toolbar consult-actions">
          {agenda.canEdit && (
            <Link
              replace
              className="button button-primary"
              href={`/cronograma/${id}${origin}`}
            >
              Editar
            </Link>
          )}
          {!agenda.canEdit && rehearsal?.manages && !rehearsal.closed && (
            <Link
              replace
              className="button button-primary"
              href={`/cronograma/${id}${origin}`}
            >
              Editar
            </Link>
          )}
          <details className="consult-share">
            <summary
              className="button button-outline consult-more"
              aria-label="Más acciones"
            >
              <EllipsisVertical size={20} aria-hidden="true" />
            </summary>
            <div className="consult-share-menu">
              {canShare && (
                <Link
                  className="button button-outline"
                  href={`/cronograma/${id}/compartir`}
                >
                  Compartir programa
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
            </div>
          </details>
        </div>
      </div>
      <MeetingNav
        id={id}
        moment="preparar"
        sub="programa"
        volver={volver}
        bare
      />
      <PrintSheet
        title={agenda.title}
        date={agenda.date}
        blocks={agenda.blocks}
      />
      {agenda.hasDraft && <p className="muted">Hay cambios sin publicar.</p>}
      {tarea && taskMessages[tarea] && (
        <p
          className={`notice${["tomada", "permiso", "cerrada", "guardar"].includes(tarea) ? " error" : ""}`}
          role="status"
        >
          {taskMessages[tarea]}
        </p>
      )}
      <section className="panel" aria-label="Actividades">
        <ScopedAgenda
          blocks={agenda.blocks}
          editHref={agenda.canEdit ? `/cronograma/${id}${origin}` : undefined}
          personalized={!!agenda.viewer}
          tasks={tasks}
          meetingId={id}
          volver={volver}
        />
      </section>
      <ProgramaTeamContent id={id} />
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
