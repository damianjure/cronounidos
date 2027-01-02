import { MeetingNotes } from "@/components/meeting/meeting-notes";
import { logEvent } from "@/lib/log";
import { talkbackName } from "@/components/meeting/talkback";
import type { Talkback } from "@/lib/staffing/board";
import { MyMessage } from "@/components/meeting/my-message";
import { myMessages } from "@/lib/my-message";
import { groupSongsView, mySongBlocks } from "@/lib/music/editor-setlist";
import { TapList, TapRow } from "@/components/tap-row";
import { MeetingHeading } from "@/components/meeting/meeting-heading";
import Link from "next/link";
import { Pencil } from "lucide-react";
import { notFound } from "next/navigation";
import { z } from "zod";
import { noteList } from "@/lib/team-notes";
import { loadAgenda, MeetingHiddenError } from "@/lib/agenda/server";
import { LedDraft } from "@/components/meeting/led-draft";
import { programSpan } from "@/lib/agenda/model";
import { originQuery } from "@/lib/back-to";
import { MeetingBack } from "@/components/meeting/meeting-back";
import { loadMeetingFacts } from "@/lib/meeting-facts";
import { canShareProgram, loadMeetingNav } from "@/lib/meeting-nav";
import { meetingOrigin } from "@/lib/meeting-origin";
import { requireAccess } from "@/lib/auth";
import {
  ScopedAgenda,
  type ViewTasks,
} from "@/components/agenda/scoped-agenda";
import {
  loadTeamContentRows,
  ProgramaTeamContent,
} from "@/components/meeting/programa-team-content";
import { MeetingNav } from "@/components/meeting/meeting-nav";
import { warm, warmTabs } from "@/components/meeting/warm-tabs";
import { loadRehearsalInfo } from "@/lib/rehearsal-meeting";
import { PrintButton, PrintSheet } from "@/components/agenda/print-sheet";
import { OverflowMenu } from "@/components/overflow-menu";
import {
  ParallelLive,
  ParallelPrograms,
} from "@/components/editor/parallel-programs";
import { loadParallel } from "@/lib/parallel";
import { argentinaDate } from "@/lib/schedule-list";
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
  guardar:
    "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
};

/**
 * La vista de consulta de una reunión. Es la pantalla de `/ver` y también lo que
 * ve en `/cronograma/:id` quien no edita: ahí se muestra en el lugar, sin
 * redirigir (un `redirect()` desde el contenido ya con esqueleto tarda ~2,4 s).
 */
export async function Consultation({
  id,
  query,
}: {
  id: string;
  query: { tarea?: string; volver?: string };
}) {
  const { tarea } = query;
  if (!z.uuid().safeParse(id).success) notFound();
  const volver = await meetingOrigin(id, query.volver);
  const origin = originQuery(volver);
  const facts = loadMeetingFacts(id);
  const access = await requireAccess();
  // Drawn further down; they start here so React does not find them pending.
  warmTabs(id);
  warm(loadTeamContentRows(id));
  // CRONO-10: none of these reads depends on another.
  const [
    agenda,
    tasksRead,
    notesResult,
    messagesRead,
    rehearsal,
    navRead,
    groupsRead,
    parallel,
    talkbackRead,
  ] = await Promise.all([
    loadAgenda(id).catch((error: unknown) => {
      if (error instanceof MeetingHiddenError) return null;
      throw error;
    }),
    access.client
      ? access.client.rpc("meeting_tasks_for_me", { p_meeting: id })
      : null,
    // Notas entre equipos vinculadas a esta reunión: la base ya decide quién las lee.
    access.client
      ? access.client.rpc("list_team_notes", { p_org: access.orgId })
      : null,
    // Only a Pastor who preaches here gets rows; everybody else, none.
    access.client
      ? access.client.rpc("my_meeting_messages", { p_meeting: id })
      : null,
    // Plan 4.3 (DECISIONS 25/11/2026): un ensayo se abre como cualquier reunión y
    // lleva la etiqueta «Reunión · <equipo>». El Responsable del equipo lo edita
    // desde acá (modo simple); el resto lo ve como agenda publicada.
    loadRehearsalInfo(id).catch(() => null),
    loadMeetingNav(id),
    // Who sings in a group or a special number loads its song: the way in.
    access.client
      ? access.client.rpc("get_group_songs", { p_meeting: id })
      : null,
    access.state === "approved" ? loadParallel(access, id) : null,
    // Who does Talkback that day: the database tells it only to who serves or
    // staffs the meeting. An addition: if it fails, the line is not drawn.
    access.client
      ? access.client.rpc("meeting_talkback", { p_meeting: id })
      : null,
  ]);
  if (!agenda) return <LedDraft id={id} volver={volver} />;
  // Both are about the person: an account without one has nothing here.
  const tasksResult = agenda.viewer ? tasksRead : null;
  const messagesResult = agenda.viewer ? messagesRead : null;
  // V2 · etapa 6: tareas de la reunión para «Mi equipo» y «Lo mío». Las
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
  const ownMessages = myMessages.safeParse(messagesResult?.data ?? []);
  // Said in the log, not to everybody who opens a meeting and never preaches.
  if (messagesResult?.error || !ownMessages.success)
    logEvent("warn", "my_meeting_messages_failed", { operation: "read" });
  const talkback = agenda.viewer
    ? (talkbackRead?.data as Talkback | null)?.chosen
    : null;
  const mySongs = agenda.viewer
    ? mySongBlocks(groupSongsView.safeParse(groupsRead?.data).data ?? null)
    : [];
  const parsedNotes = noteList.safeParse(notesResult?.data ?? []);
  const meetingNotes = parsedNotes.success
    ? parsedNotes.data.filter((n) => n.meetingId === id && !n.archived)
    : [];
  const child = parallel?.kind === "child" ? parallel : null;
  const canShare = navRead.kind === "loaded" && canShareProgram(navRead.data);
  return (
    <>
      <MeetingHeading
        back={
          <MeetingBack
            id={id}
            volver={volver}
            date={agenda.date}
            parent={child?.parent}
          />
        }
        nav={{
          title: agenda.title,
          date: agenda.date,
          time: navRead.kind === "loaded" ? navRead.data.time : "",
          status: agenda.status,
          published: !agenda.draft,
        }}
        facts={await facts}
        span={programSpan(agenda.blocks)}
        actions={
          <>
            {agenda.canEdit && (
              <Link
                replace
                className="button button-outline"
                href={`/cronograma/${id}${origin}`}
              >
                <Pencil size={18} className="wide-only" aria-hidden="true" />
                Editar
              </Link>
            )}
            {!agenda.canEdit && rehearsal?.manages && !rehearsal.closed && (
              <Link
                replace
                className="button button-outline"
                href={`/cronograma/${id}${origin}`}
              >
                <Pencil size={18} className="wide-only" aria-hidden="true" />
                Editar
              </Link>
            )}
            <OverflowMenu>
              {canShare && (
                <Link href={`/cronograma/${id}/compartir`}>Compartir</Link>
              )}
              <PrintButton />
            </OverflowMenu>
          </>
        }
      >
        {rehearsal && <p className="rehearsal-private">{rehearsal.label}</p>}
      </MeetingHeading>
      <MeetingNav
        id={id}
        moment="preparar"
        sub="programa"
        volver={volver}
        bare
      />
      {child?.live && (
        <ParallelLive
          id={id}
          live={child.live}
          today={agenda.date === argentinaDate()}
        />
      )}
      <PrintSheet
        title={agenda.title}
        date={agenda.date}
        blocks={agenda.blocks}
      />
      {agenda.hasDraft && agenda.canEdit && (
        <p className="muted">Hay cambios sin publicar.</p>
      )}
      {tarea && taskMessages[tarea] && (
        <p
          className={`notice${["tomada", "permiso", "cerrada", "guardar"].includes(tarea) ? " error" : ""}`}
          role="status"
        >
          {taskMessages[tarea]}
        </p>
      )}
      {ownMessages.success && ownMessages.data.length > 0 && (
        <div className="fold-list my-message">
          {ownMessages.data.map((message) => (
            <MyMessage key={message.id} meetingId={id} message={message} />
          ))}
        </div>
      )}
      {mySongs.length > 0 && (
        <TapList label="Tu canción">
          {mySongs.map((block) => (
            <TapRow
              key={block.blockKey}
              href={`/repertorio/${id}#grupos`}
              title={`Tu canción en ${block.name}`}
              detail={
                !block.songs.length
                  ? "Cargá la canción y la letra"
                  : block.songs.some((song) => !song.lyrics)
                    ? "Falta la letra"
                    : "Ya está cargada"
              }
            />
          ))}
        </TapList>
      )}
      {talkback && <p className="muted">Talkback: {talkbackName(talkback)}</p>}
      <section className="agenda-page" aria-label="Actividades" data-desk>
        <ScopedAgenda
          desk
          blocks={agenda.blocks}
          editHref={agenda.canEdit ? `/cronograma/${id}${origin}` : undefined}
          personalized={!!agenda.viewer}
          wholeMeeting={agenda.wholeMeeting}
          tasks={tasks}
          meetingId={id}
          volver={volver}
        />
      </section>
      <ProgramaTeamContent id={id} volver={volver} />
      {parallel?.kind === "main" && (
        <ParallelPrograms parentId={id} data={parallel} canAdd={false} />
      )}
      <MeetingNotes notes={meetingNotes} />
    </>
  );
}
