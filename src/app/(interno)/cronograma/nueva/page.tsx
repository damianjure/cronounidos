import { notFound } from "next/navigation";
import {
  EditorPermissionDeniedError,
  canEditMeetings,
  editorContext,
  loadCatalog,
} from "@/lib/editor/server";
import { loadMyResponsibleTeams } from "@/lib/rehearsal-meeting";
import {
  NewMeetingForm,
  NewRehearsalForm,
} from "@/components/editor/new-meeting-form";
export const metadata = { title: "Nueva reunión" };

export default async function NewMeeting({
  searchParams,
}: {
  searchParams: Promise<{ date?: string }>;
}) {
  const { date } = await searchParams;
  const defaultDate =
    date &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(`${date}T12:00:00Z`)) &&
    new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date
      ? date
      : undefined;
  // Plan 4.3 (DECISIONS 25/11/2026): el Responsable no necesita permiso de
  // planificación para crear el ensayo de su equipo, así que la puerta del
  // editor no es la única. Quien no edita reuniones y no responde ningún equipo
  // no tiene nada que hacer acá.
  const canEdit = await canEditMeetings();
  let rehearsalTeams: { id: string; name: string }[] = [];
  try {
    rehearsalTeams = await loadMyResponsibleTeams();
  } catch (error) {
    // Una lectura fallida de tus equipos no se disfraza de «no sos Responsable»:
    // si además podés editar reuniones, la pantalla sigue con el alta común.
    if (!canEdit) throw error;
  }
  if (!canEdit && rehearsalTeams.length === 0) notFound();
  if (!canEdit)
    return (
      <>
        <div className="page-heading">
          <h1>Nueva reunión de equipo</h1>
        </div>
        <NewRehearsalForm teams={rehearsalTeams} defaultDate={defaultDate} />
      </>
    );
  let a: Awaited<ReturnType<typeof editorContext>>;
  try {
    a = await editorContext();
  } catch (error) {
    if (error instanceof EditorPermissionDeniedError) notFound();
    throw error;
  }
  const [catalog, result, baseRows, teamRows] = await Promise.all([
    loadCatalog(),
    a.client.from("meeting_templates").select("id,name").eq("org_id", a.orgId),
    a.client
      .from("meeting_bases")
      .select("id,name,weekdays,start_local_time")
      .eq("org_id", a.orgId)
      .is("archived_at", null)
      .order("name"),
    // Pregunta 3: los equipos activos de la iglesia. Una lectura fallida no se
    // disfraza de «no hay equipos»: la pantalla lo dice.
    a.client
      .from("teams")
      .select("id,name")
      .eq("org_id", a.orgId)
      .eq("active", true)
      .order("name"),
  ]);
  if (result.error) throw new Error("No se pudieron consultar las plantillas.");
  // Bases are optional: a failed read just hides the selector.
  const bases = (baseRows.error ? [] : (baseRows.data ?? [])).map((b) => ({
    id: String(b.id),
    name: String(b.name),
    weekdays: b.weekdays as number[],
    startLocalTime: String(b.start_local_time).slice(0, 5),
  }));
  const teams = (teamRows.error ? [] : (teamRows.data ?? [])).map((t) => ({
    id: String(t.id),
    name: String(t.name),
  }));
  return (
    <>
      <div className="page-heading">
        <h1>Nueva reunión</h1>
      </div>
      {/* Un Responsable que además edita reuniones ve la tarjeta de su ensayo
          antes del alta común: es la misma pantalla (flujo del 25/11/2026). */}
      {rehearsalTeams.length > 0 && (
        <NewRehearsalForm teams={rehearsalTeams} defaultDate={defaultDate} />
      )}
      <NewMeetingForm
        heading={rehearsalTeams.length > 0 ? "Reunión general" : undefined}
        defaultDate={defaultDate}
        types={catalog.meetingTypes}
        series={catalog.series}
        templates={result.data ?? []}
        bases={bases}
        teams={teams}
        teamsFailed={Boolean(teamRows.error)}
      />
    </>
  );
}
