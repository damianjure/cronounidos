import { ChevronLeft } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { backTo } from "@/lib/back-to";
import { argentinaDate } from "@/lib/schedule-list";
import {
  EditorPermissionDeniedError,
  canEditMeetings,
  editorContext,
  loadCatalog,
  managesTemplates,
} from "@/lib/editor/server";
import {
  loadActiveTeams,
  loadMyResponsibleTeams,
} from "@/lib/rehearsal-meeting";
import {
  NewMeetingForm,
  NewRehearsalForm,
} from "@/components/editor/new-meeting-form";
import { latestPerMeeting, proposedBlank } from "@/lib/new-meeting";
export const metadata = { title: "Nueva reunión" };

type Params = {
  date?: string;
  tipo?: string;
  volver?: string;
  /** «1»: from Ajustes, straight to the date of the example. */
  ejemplo?: string;
  /** «1»: from «Más › Ayuda», with the tour going. */
  recorrido?: string;
};

// Where the person came from, from a closed list: never a URL taken as sent.
export default async function NewMeeting({
  searchParams,
}: {
  searchParams: Promise<Params>;
}) {
  const { date, tipo, volver, ejemplo, recorrido } = await searchParams;
  const defaultDate =
    date &&
    /^\d{4}-\d{2}-\d{2}$/.test(date) &&
    !Number.isNaN(Date.parse(`${date}T12:00:00Z`)) &&
    new Date(`${date}T12:00:00Z`).toISOString().slice(0, 10) === date
      ? date
      : undefined;
  const back = backTo(volver, defaultDate);
  const backLink = (
    <Link className="back-link" href={back.href}>
      <ChevronLeft size={18} aria-hidden="true" />
      {back.label}
    </Link>
  );
  // Plan 4.3 (DECISIONS 25/11/2026): el Responsable no necesita permiso de
  // planificación para crear el ensayo de su equipo, así que la puerta del
  // editor no es la única. Quien no edita reuniones y no responde ningún equipo
  // no tiene nada que hacer acá.
  const teamsRead = loadMyResponsibleTeams();
  teamsRead.catch(() => null); // read below
  const canEdit = await canEditMeetings();
  let rehearsalTeams: { id: string; name: string }[] = [];
  try {
    rehearsalTeams = await teamsRead;
  } catch (error) {
    // Una lectura fallida de tus equipos no se disfraza de «no sos Responsable»:
    // si además podés editar reuniones, la pantalla sigue con el alta común.
    if (!canEdit) throw error;
  }
  if (!canEdit && rehearsalTeams.length === 0) notFound();
  // A failed read is said on screen: the meeting can still be created and the
  // teams invited later from «Personas».
  const invitableRead = rehearsalTeams.length
    ? loadActiveTeams().catch(() => null)
    : [];
  if (!canEdit) {
    const invitable = await invitableRead;
    return (
      <>
        {backLink}
        <div className="page-heading">
          <h1>Nueva reunión de equipo</h1>
        </div>
        <NewRehearsalForm
          teams={rehearsalTeams}
          invitable={invitable ?? []}
          invitableFailed={invitable === null}
          defaultDate={defaultDate}
        />
      </>
    );
  }
  let a: Awaited<ReturnType<typeof editorContext>>;
  try {
    a = await editorContext();
  } catch (error) {
    if (error instanceof EditorPermissionDeniedError) notFound();
    throw error;
  }
  // «Copiar la anterior»: recent meetings, never cancelled or team ones. Past
  // and ahead are read apart so a long calendar cannot crowd out the past.
  const today = argentinaDate(new Date());
  const recent = () =>
    a.client
      .from("meetings")
      .select("id,title,date,start_local_time,base_id")
      .eq("org_id", a.orgId)
      .neq("status", "cancelled")
      .is("owner_team_id", null)
      .is("parent_meeting_id", null);
  const [catalog, result, baseRows, teamRows, pastRows, aheadRows, invitable] =
    await Promise.all([
      loadCatalog(),
      a.client
        .from("meeting_templates")
        .select("id,name")
        .eq("org_id", a.orgId),
      a.client
        .from("meeting_bases")
        .select(
          "id,name,weekdays,start_local_time,title,meeting_type_id,template_id,meeting_base_teams(team_id)",
        )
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
      recent()
        .lte("date", today)
        .order("date", { ascending: false })
        .limit(200),
      recent().gt("date", today).order("date").limit(50),
      invitableRead,
    ]);
  if (result.error) throw new Error("No se pudieron consultar las plantillas.");
  // Making a meeting from the ready-made example keeps it as a template too:
  // offered while there is none, to who may keep them.
  const offersExample = !result.data?.length && (await managesTemplates());
  // Bases are optional: a failed read says so and offers to retry.
  const bases = (baseRows.error ? [] : (baseRows.data ?? [])).map((b) => ({
    id: String(b.id),
    name: String(b.name),
    weekdays: b.weekdays as number[],
    startLocalTime: String(b.start_local_time).slice(0, 5),
    title: (b.title as string | null) ?? null,
    meetingTypeId: (b.meeting_type_id as string | null) ?? null,
    templateId: (b.template_id as string | null) ?? null,
    teamIds: ((b.meeting_base_teams ?? []) as { team_id: string }[]).map(
      (t) => t.team_id,
    ),
  }));
  // A failed read hides «Copiar la anterior»; the other ways keep working.
  const previous = latestPerMeeting(
    [pastRows, aheadRows]
      .flatMap((r) => (r.error ? [] : (r.data ?? [])))
      .map((m) => ({
        id: String(m.id),
        title: String(m.title),
        date: String(m.date),
        startLocalTime: String(m.start_local_time).slice(0, 5),
        baseId: (m.base_id as string | null) ?? null,
      })),
    today,
  );
  const teams = (teamRows.error ? [] : (teamRows.data ?? [])).map((t) => ({
    id: String(t.id),
    name: String(t.name),
  }));
  // «En blanco» starts from the last meeting: its next free date, its time and
  // its teams. Without knowing which days are taken, nothing is proposed.
  const proposal =
    pastRows.error || aheadRows.error
      ? null
      : proposedBlank(
          previous[0],
          [...(pastRows.data ?? []), ...(aheadRows.data ?? [])].map((m) =>
            String(m.date),
          ),
          today,
        );
  const invited = proposal
    ? await a.client
        .from("meeting_teams")
        .select("team_id")
        .eq("meeting_id", previous[0].id)
    : null;
  const lastTeams = new Set(
    (invited?.error ? [] : (invited?.data ?? [])).map((t) => String(t.team_id)),
  );
  const blank = proposal && {
    ...proposal,
    teamIds: teams.filter((t) => lastTeams.has(t.id)).map((t) => t.id),
  };
  // Someone who edits meetings and also leads a team picks one form at a time.
  const both = rehearsalTeams.length > 0;
  const forTeam = both && tipo === "equipo";
  const query = new URLSearchParams();
  if (defaultDate) query.set("date", defaultDate);
  if (volver) query.set("volver", volver);
  const hrefFor = (kind: "general" | "equipo") => {
    const next = new URLSearchParams(query);
    if (kind === "equipo") next.set("tipo", kind);
    const text = next.toString();
    return text ? `/cronograma/nueva?${text}` : "/cronograma/nueva";
  };
  const title = (
    <div className="page-heading">
      <h1>Nueva reunión</h1>
    </div>
  );
  const choice = both && (
    <nav className="section-tabs" aria-label="Qué reunión crear">
      <Link
        href={hrefFor("general")}
        aria-current={forTeam ? undefined : "page"}
      >
        General
      </Link>
      <Link
        href={hrefFor("equipo")}
        aria-current={forTeam ? "page" : undefined}
      >
        De mi equipo
      </Link>
    </nav>
  );
  return forTeam ? (
    <>
      {backLink}
      {title}
      {choice}
      <NewRehearsalForm
        teams={rehearsalTeams}
        invitable={invitable ?? []}
        invitableFailed={invitable === null}
        defaultDate={defaultDate}
      />
    </>
  ) : (
    <NewMeetingForm
      header={{ back: backLink, title }}
      intro={choice}
      defaultDate={defaultDate}
      example={offersExample}
      startWithExample={offersExample && ejemplo === "1"}
      startTour={recorrido === "1"}
      types={catalog.meetingTypes}
      series={catalog.series}
      templates={result.data ?? []}
      bases={bases}
      basesFailed={Boolean(baseRows.error)}
      previous={previous}
      blank={blank}
      teams={teams}
      teamsFailed={Boolean(teamRows.error)}
    />
  );
}
