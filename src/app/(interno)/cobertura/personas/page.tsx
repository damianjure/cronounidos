import { EmptyState } from "@/components/empty-state";
import { isDbError } from "@/lib/db-errors";
import { notFound } from "next/navigation";
import { ActionForm } from "@/components/action-form";
import { CoverageMeetingPicker } from "@/components/coverage-meeting-picker";
import { CoverageMonthNav, CoverageTabs } from "@/components/coverage-tabs";
import { requireAccess } from "@/lib/auth";
import { calendarSnapshot, monthRange } from "@/lib/calendar/model";
import { staffing } from "@/lib/staffing/model";
import {
  availablePeople,
  candidatesFor,
  groupByState,
  peopleMatrix,
} from "@/lib/staffing/people-matrix";
import { staffPosition } from "@/lib/staffing-actions";
import { permissionRpc } from "@/lib/permission-rpc";

// «Personas» view of the coverage matrix (U13): who confirmed, who has not
// answered, who is not available, who is free. Tapping an EMPTY position lists
// the people available for it; assigning goes through the existing flow.
export const metadata = { title: "Calendario · Personas" };

export default async function PeopleMatrix({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; reunion?: string }>;
}) {
  const query = await searchParams;
  const month =
    query.month ??
    new Intl.DateTimeFormat("sv-SE", {
      timeZone: "America/Argentina/Buenos_Aires",
      year: "numeric",
      month: "2-digit",
    }).format(new Date());
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  let range;
  try {
    range = monthRange(month);
  } catch {
    notFound();
  }
  const calendar = await access.client.rpc("calendar_overview", {
    p_org: access.orgId,
    p_from: range.from,
    p_to: range.to,
  });
  const forbidden = isDbError(calendar.error, "forbidden");
  if (forbidden) notFound();
  if (calendar.error) throw new Error("No se pudo consultar el calendario.");
  const meetings = calendarSnapshot.parse(calendar.data).meetings;
  const selected = meetings.find((m) => m.id === query.reunion) ?? meetings[0];
  const tabs = (
    <>
      <CoverageTabs current="personas" month={month} showPersonas />
      <CoverageMonthNav
        base="/cobertura/personas"
        label={new Intl.DateTimeFormat("es-AR", {
          month: "long",
          year: "numeric",
          timeZone: "UTC",
        }).format(new Date(`${month}-01T12:00:00Z`))}
        previous={range.previous}
        next={range.next}
      />
    </>
  );
  if (!selected) {
    // An empty month and a missing permission look the same here (the
    // calendar RPC returns no rows instead of failing), so check first.
    const { data: canPlan } = await permissionRpc(
      access.client,
      "can_edit_meetings",
      {
        p_org: access.orgId,
      },
    );
    if (!canPlan) notFound();
    return (
      <>
        <h1>Reuniones</h1>
        {tabs}
        <p className="panel empty">No hay reuniones en este mes.</p>
      </>
    );
  }
  const [matrix, staff] = await Promise.all([
    access.client.rpc("people_matrix", { p_meeting: selected.id }),
    access.client.rpc("get_meeting_staffing", { p_meeting: selected.id }),
  ]);
  if (isDbError(matrix.error, "forbidden")) notFound();
  if (matrix.error || staff.error)
    throw new Error("No se pudo consultar la matriz de personas.");
  const groups = groupByState(peopleMatrix.parse(matrix.data));
  const view = staffing.parse(staff.data);
  const allEmpty = view.teams.flatMap((t) =>
    t.positions
      .filter((p) => !p.assignment)
      .map((p) => ({ ...p, team: t.name, teamId: t.id })),
  );
  // MC-6: only the first 30 are listed (each one reads its candidates); say so.
  const empty = allEmpty.slice(0, 30);
  const hiddenEmpty = allEmpty.length - empty.length;
  // V2 · etapa 4: quienes dijeron «puedo» para esta fecha van primero. Si la
  // lectura falla se mantiene el orden de siempre (no cambia quién se ofrece).
  const canByTeam = new Map<string, Set<string>>();
  await Promise.all(
    [...new Set(empty.map((p) => p.teamId))].map(async (teamId) => {
      const r = await access.client.rpc("team_availability", {
        p_team: teamId,
        p_dates: [selected.date],
      });
      const rows = Array.isArray(r.data) ? r.data : [];
      canByTeam.set(
        teamId,
        new Set(
          rows
            .filter((x: { answer?: string }) => x.answer === "can")
            .map((x: { person_id: string }) => x.person_id),
        ),
      );
    }),
  );
  const options = await Promise.all(
    empty.map(async (p) => {
      const r = await access.client.rpc("available_people_for_position", {
        p_position: p.id,
      });
      const parsed = availablePeople.safeParse(r.data);
      return [
        p.id,
        parsed.success
          ? candidatesFor(parsed.data, new Set(), canByTeam.get(p.teamId))
          : [],
      ] as const;
    }),
  );
  const byPosition = new Map(options);
  return (
    <>
      <div className="page-heading">
        <h1>Reuniones</h1>
      </div>
      {tabs}
      <CoverageMeetingPicker
        month={month}
        selected={selected.id}
        meetings={meetings}
      />
      <div className="grid">
        {groups.map((g) => (
          <section className="panel" key={g.state} data-state={g.state}>
            <h2>
              {g.label} <small>({g.people.length})</small>
            </h2>
            {g.people.length ? (
              <ul className="member-list">
                {g.people.map((p) => (
                  <li key={p.personId}>
                    {p.name}
                    {p.teams.length ? (
                      <small> · {p.teams.join(", ")}</small>
                    ) : null}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">Nadie.</p>
            )}
          </section>
        ))}
      </div>
      {!empty.length ? (
        <EmptyState framed title="No hay puestos vacíos." />
      ) : (
        <section className="panel">
          <h2>Puestos vacíos</h2>
          {hiddenEmpty > 0 && (
            <p className="muted" role="status">
              Se muestran los primeros {empty.length}; faltan{" "}
              {hiddenEmpty === 1
                ? "1 puesto vacío más"
                : `${hiddenEmpty} puestos vacíos más`}
              . Usá la cobertura por equipo para ver el resto.
            </p>
          )}
          <ul className="member-list">
            {empty.map((p) => (
              <li key={p.id}>
                <details>
                  <summary>
                    {p.team} · {p.role}
                  </summary>
                  {(byPosition.get(p.id) ?? []).length === 0 && (
                    <p className="muted">Nadie disponible para este puesto.</p>
                  )}
                  {(byPosition.get(p.id) ?? []).map((c) => (
                    <ActionForm
                      action={staffPosition}
                      className="editor-toolbar"
                      key={c.personId}
                    >
                      <input
                        type="hidden"
                        name="meetingId"
                        value={selected.id}
                      />
                      <input
                        type="hidden"
                        name="version"
                        value={view.version}
                      />
                      <input type="hidden" name="positionId" value={p.id} />
                      <input type="hidden" name="personId" value={c.personId} />
                      <input type="hidden" name="ack" value="yes" />
                      <span>
                        {c.name}
                        {c.busy ? " · ya tiene otra tarea en esta reunión" : ""}
                      </span>
                      <button className="button button-outline">Asignar</button>
                    </ActionForm>
                  ))}
                </details>
              </li>
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
