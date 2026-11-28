import { SubmitButton } from "@/components/submit-button";
import {
  participationLabel,
  participationState,
  type Attendance,
  type NonTeamAttendance,
  type TeamAttendance,
} from "@/lib/cierre-participation";
import {
  setCierreParticipation,
  setNonTeamParticipation,
  setParticipation,
} from "@/app/(interno)/cronograma/[id]/participacion/actions";

const legacyErrors: Record<string, string> = {
  datos: "Elegí un estado válido y una nota de hasta 200 caracteres.",
  permiso: "Solo el Responsable del equipo o Admin registra la participación.",
  guardar: "No se pudo guardar. Intentá de nuevo.",
};

export function AttendanceNotice({
  ok,
  error,
  legacy = false,
}: {
  ok?: boolean;
  error?: string;
  legacy?: boolean;
}) {
  if (ok)
    return (
      <p className="notice" role="status">
        Participación guardada.
      </p>
    );
  if (!error) return null;
  const message =
    error === "permiso" && !legacy
      ? "No tenés permiso para corregir esta participación."
      : (legacyErrors[error] ?? legacyErrors.guardar);
  return (
    <p className="notice error" role="alert">
      {message}
    </p>
  );
}

export function AttendanceHelp() {
  return (
    <p className="muted">
      Quien trabajó parte de la reunión también recibe la solicitud de feedback.
      Si alguien estaba confirmado y no se corrige, cuenta como participante.
      Podés corregirlo incluso después del cierre.
    </p>
  );
}

function AttendanceFields({ row }: { row: Attendance }) {
  return (
    <>
      <span>
        <strong>{row.name}</strong> · {participationLabel[row.effective]}
        {row.state && row.setBy ? ` (corregido por ${row.setBy})` : ""}
      </span>
      <label className="field">
        Estado
        <select
          name="state"
          defaultValue={
            row.state ??
            (row.effective === "unconfirmed" ? "worked" : row.effective)
          }
        >
          {participationState.options.map((state) => (
            <option key={state} value={state}>
              {participationLabel[state]}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        Nota (opcional)
        <input name="note" maxLength={200} defaultValue={row.note ?? ""} />
      </label>
      <SubmitButton variant="outline">Guardar</SubmitButton>
    </>
  );
}

const correctionDate = new Intl.DateTimeFormat("es-AR", {
  dateStyle: "short",
  timeStyle: "short",
  timeZone: "America/Argentina/Buenos_Aires",
});

function AttendanceHistory({ row }: { row: Attendance }) {
  if (!row.history.length) return null;
  return (
    <details className="page-help">
      <summary>Historial de {row.name}</summary>
      <ul className="member-list">
        {row.history.map((entry, index) => {
          const date = new Date(entry.at);
          return (
            <li key={`${entry.at}-${index}`}>
              <time dateTime={entry.at}>
                {Number.isFinite(+date)
                  ? correctionDate.format(date)
                  : entry.at}
              </time>
              {entry.by && ` · ${entry.by}`} ·{" "}
              {entry.from && `${participationLabel[entry.from]} → `}
              {participationLabel[entry.to]}
              {entry.note && <p>{entry.note}</p>}
            </li>
          );
        })}
      </ul>
    </details>
  );
}

export function TeamAttendanceForms({
  id,
  teamId,
  rows,
  legacy = false,
}: {
  id: string;
  teamId: string;
  rows: TeamAttendance[];
  legacy?: boolean;
}) {
  return rows.map((row) => (
    <div key={row.personId}>
      <form
        action={legacy ? setParticipation : setCierreParticipation}
        className="editor-toolbar"
      >
        <input type="hidden" name="meetingId" value={id} />
        <input type="hidden" name="teamId" value={teamId} />
        <input type="hidden" name="personId" value={row.personId} />
        <AttendanceFields row={row} />
      </form>
      {!legacy && <AttendanceHistory row={row} />}
    </div>
  ));
}

export function NonTeamAttendanceForms({
  id,
  attendance,
}: {
  id: string;
  attendance: NonTeamAttendance;
}) {
  return (
    <section className="panel stack" aria-labelledby="non-team-attendance">
      <h2 id="non-team-attendance">Participantes e invitados</h2>
      {(["participant", "guest"] as const).map((kind) => {
        const rows =
          kind === "participant" ? attendance.participants : attendance.guests;
        return (
          <div key={kind}>
            <h3>{kind === "participant" ? "Participantes" : "Invitados"}</h3>
            {!rows.length && (
              <p className="muted">
                {kind === "participant"
                  ? "No hay participantes registrados."
                  : "No hay invitados registrados."}
              </p>
            )}
            {rows.map((row) => (
              <div key={row.id}>
                {row.kind === "group" && <small className="muted">Grupo</small>}
                <form
                  action={setNonTeamParticipation}
                  className="editor-toolbar"
                >
                  <input type="hidden" name="meetingId" value={id} />
                  <input type="hidden" name="kind" value={kind} />
                  <input type="hidden" name="attendeeId" value={row.id} />
                  <AttendanceFields row={row} />
                </form>
                <AttendanceHistory row={row} />
              </div>
            ))}
          </div>
        );
      })}
    </section>
  );
}
