import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { SubmitButton } from "@/components/submit-button";
import {
  answerLabel,
  baseDates,
  upcomingSundays,
} from "@/lib/availability/dates";
import { dateLabel } from "@/lib/date-label";
import { absenceRows, groupAbsences } from "@/lib/availability/absences";
import { TeamAbsences } from "@/components/availability/team-absences";
import {
  requestAvailability,
  requestAvailabilityFromBase,
  resendAvailability,
} from "@/app/(interno)/disponibilidad/actions";
import { argentinaDate } from "@/lib/schedule-list";
import { consultFormation } from "@/app/(interno)/mi-area/equipo/actions";
import type { ApprovedAccess } from "@/lib/staffing/board";
import type { TeamFormation } from "@/lib/formations";

const okMessages: Record<string, string> = {
  consultada: "Consulta enviada. Las respuestas aparecen acá.",
  reenviada: "Consulta reenviada.",
};
const errorMessages: Record<string, string> = {
  fechas: "Elegí al menos una fecha que no haya pasado.",
  permiso: "No tenés permiso para consultar a este equipo.",
  guardar: "No se pudo guardar. Intentá de nuevo.",
  asignada:
    "Esa persona ya está asignada en esa fecha: no hace falta consultar.",
  noconsultada: "Esa fecha ya no está entre las consultas de esa persona.",
  formacion: "Elegí una formación con personas y al menos una fecha.",
  vacia: "Esa formación todavía no tiene personas.",
};
const teams = z.array(z.object({ teamId: z.uuid(), name: z.string() }));
const board = z.array(
  z.object({
    person_id: z.uuid(),
    name: z.string(),
    date: z.string(),
    answer: z.enum(["can", "cannot", "pending"]),
    auto_absence: z.boolean(),
    assigned: z.boolean(),
    meeting_id: z.uuid().nullable(),
    role_name: z.string().nullish(),
  }),
);
const askable = z.array(
  z.object({
    person_id: z.uuid(),
    name: z.string(),
    role_id: z.uuid().nullable(),
    role_name: z.string().nullable(),
    is_primary: z.boolean(),
  }),
);
const offeredBoard = z.array(
  z.object({
    person_id: z.uuid(),
    name: z.string(),
    day: z.string(),
    role_name: z.string().nullish(),
    assigned: z.boolean(),
  }),
);
const cross = z.array(
  z.object({ person_id: z.uuid(), date: z.string(), other_team: z.string() }),
);

/**
 * Plan 6.1: la disponibilidad del equipo pasó a ser una pestaña de «Equipo».
 * Consulta fechas (la misma acción de siempre), muestra quién puede cada una y
 * suma «Consultar a esta formación»: la consulta de disponibilidad con la
 * función de cada persona marcada. Consultar no asigna.
 */
export async function TeamAvailability({
  access,
  teamId,
  formations,
  ok,
  error,
  titled,
  programTeamId,
  from,
}: {
  access: ApprovedAccess;
  /** Equipo pedido; si falta, se usa el primero que la persona puede consultar. */
  teamId?: string;
  /** Formaciones del equipo, solo si quien mira es su Responsable. */
  formations: TeamFormation[];
  ok?: string;
  error?: string;
  /** The page title already names the team. */
  titled?: boolean;
  /** Shown as «Coordinación», its name everywhere else. */
  programTeamId?: string;
  /** Habitual meeting whose days are offered; without it, Sundays. */
  from?: string;
}) {
  const listed = teams.safeParse(
    (await access.client.rpc("list_askable_teams", { p_org: access.orgId }))
      .data,
  );
  const managed = listed.success ? listed.data : [];
  const team = managed.find((t) => t.teamId === teamId) ?? managed[0];
  if (!team) notFound();
  const href = (id: string) =>
    `/mi-area/equipo?tab=disponibilidad&equipo=${id}`;
  const result = await access.client.rpc("team_availability", {
    p_team: team.teamId,
    p_dates: null,
  });
  const rows = board.safeParse(result.data);
  const failed = !!result.error || !rows.success;
  // El aviso de cruce es un complemento: si falla, el tablero sigue igual.
  const crossRows = cross.safeParse(
    (
      await access.client.rpc("team_cross_assignments", {
        p_team: team.teamId,
        p_dates: null,
      })
    ).data,
  );
  const otherTeam = new Map(
    (crossRows.success ? crossRows.data : []).map((c) => [
      `${c.person_id}|${c.date}`,
      c.other_team,
    ]),
  );
  // Cada persona con las funciones que tiene acá: el formulario pregunta por la
  // principal salvo que el Responsable elija otra.
  const askRows = askable.safeParse(
    (await access.client.rpc("team_askable_people", { p_team: team.teamId }))
      .data,
  );
  const askPeople = new Map<
    string,
    { name: string; roles: { id: string; name: string; primary: boolean }[] }
  >();
  for (const r of askRows.success ? askRows.data : []) {
    const entry = askPeople.get(r.person_id) ?? { name: r.name, roles: [] };
    if (r.role_id && r.role_name)
      entry.roles.push({
        id: r.role_id,
        name: r.role_name,
        primary: r.is_primary,
      });
    askPeople.set(r.person_id, entry);
  }
  const functionPicks = (
    <details className="page-help">
      <summary>Para qué función</summary>
      {[...askPeople.entries()]
        .filter(([, p]) => p.roles.length > 0)
        .map(([id, p]) => (
          <label key={id} className="field">
            {p.name}
            <select
              name={`fn-${id}`}
              defaultValue={(p.roles.find((r) => r.primary) ?? p.roles[0]).id}
            >
              {p.roles.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name}
                  {r.primary ? " (principal)" : ""}
                </option>
              ))}
            </select>
          </label>
        ))}
    </details>
  );
  const hasPicks = [...askPeople.values()].some((p) => p.roles.length > 0);
  // Días que las personas ofrecieron por su cuenta. Un complemento: si falla, el
  // resto queda igual.
  const offeredRows = offeredBoard.safeParse(
    (await access.client.rpc("team_offered_days", { p_team: team.teamId }))
      .data,
  );
  const offeredByDate = new Map<string, z.infer<typeof offeredBoard>>();
  for (const o of offeredRows.success ? offeredRows.data : [])
    offeredByDate.set(o.day, [...(offeredByDate.get(o.day) ?? []), o]);
  const today = argentinaDate();
  // Los días «no puedo» cargados, a la vista de entrada. Un complemento: si
  // falla, el resto queda igual.
  const absenceData = absenceRows.safeParse(
    (await access.client.rpc("team_absences", { p_team: team.teamId })).data,
  );
  const absentPeople = groupAbsences(
    absenceData.success ? absenceData.data : [],
    today,
  );
  // Reuniones habituales (generales o de este equipo): consultar desde una no
  // crea reunión.
  const bases = z
    .array(
      z.object({
        id: z.uuid(),
        name: z.string(),
        team_id: z.uuid().nullable(),
        weekdays: z.array(z.number()),
        start_local_time: z.string(),
      }),
    )
    .safeParse(
      (
        await access.client
          .from("meeting_bases")
          .select("id,name,team_id,weekdays,start_local_time")
          .eq("org_id", access.orgId)
          .is("archived_at", null)
          .order("name")
      ).data,
    );
  const usableBases = (bases.success ? bases.data : []).filter(
    (b) => b.team_id === null || b.team_id === team.teamId,
  );
  const base = usableBases.find((b) => b.id === from);
  const days = base
    ? baseDates(base.weekdays, today, 6)
    : upcomingSundays(today);
  const sources = [
    { id: undefined, label: "Domingos" },
    ...usableBases.map((b) => ({
      id: b.id,
      label: `${b.name} · ${b.start_local_time.slice(0, 5)}`,
    })),
  ];
  const byDate = new Map<string, z.infer<typeof board>>();
  for (const r of rows.success ? rows.data : [])
    byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]);
  const wholeTeam = formations.filter((f) => f.members.length > 0);
  return (
    <>
      {!titled && <h2>Disponibilidad de {team.name}</h2>}
      {managed.length > 1 && (
        <nav aria-label="Equipos">
          <ul className="team-pills">
            {managed.map((t) => (
              <li key={t.teamId}>
                <Link
                  aria-current={t.teamId === team.teamId ? "page" : undefined}
                  href={href(t.teamId)}
                >
                  {t.teamId === programTeamId ? "Coordinación" : t.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      )}
      {ok && okMessages[ok] && (
        <p className="notice" role="status">
          {okMessages[ok]}
        </p>
      )}
      {error && errorMessages[error] && (
        <p className="notice error" role="alert">
          {errorMessages[error]}
        </p>
      )}
      <section className="panel" aria-labelledby="ask-title">
        <h2 id="ask-title">Consultar fechas</h2>
        {usableBases.length > 0 && (
          <nav aria-label="Fechas de">
            <ul className="team-pills">
              {sources.map((x) => (
                <li key={x.id ?? "domingos"}>
                  <Link
                    aria-current={x.id === base?.id ? "true" : undefined}
                    href={
                      x.id
                        ? `${href(team.teamId)}&desde=${x.id}`
                        : href(team.teamId)
                    }
                  >
                    {x.label}
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
        {base && <p className="muted">Consultar no crea la reunión.</p>}
        <form
          key={base?.id ?? "domingos"}
          action={base ? requestAvailabilityFromBase : requestAvailability}
          className="field-grid"
        >
          <input type="hidden" name="teamId" value={team.teamId} />
          {base && <input type="hidden" name="baseId" value={base.id} />}
          <fieldset className="field">
            <legend className="sr-only">Fechas</legend>
            {days.map((d) => (
              <label key={d}>
                <input type="checkbox" name="dates" value={d} /> {dateLabel(d)}
              </label>
            ))}
          </fieldset>
          {!base && (
            <label className="field">
              Otra fecha (opcional)
              <input type="date" name="extra" min={today} />
            </label>
          )}
          {hasPicks && functionPicks}
          <div>
            <SubmitButton pendingText="Consultando…">
              Consultar a todo el equipo
            </SubmitButton>
          </div>
        </form>
      </section>
      {wholeTeam.length > 0 && (
        <section className="panel" aria-labelledby="ask-formation-title">
          <h2 id="ask-formation-title">Consultar a esta formación</h2>
          <p className="muted">
            A cada persona le llega la consulta con su función de la formación.
            Nadie queda asignado hasta que responde que puede.
          </p>
          <form action={consultFormation} className="field-grid">
            <input type="hidden" name="teamId" value={team.teamId} />
            <label className="field">
              Formación
              <select name="formation" required defaultValue="">
                <option value="" disabled>
                  Elegí una formación
                </option>
                {wholeTeam.map((f) => (
                  <option key={f.id} value={f.id}>
                    {f.name} · {f.members.length}{" "}
                    {f.members.length === 1 ? "persona" : "personas"}
                  </option>
                ))}
              </select>
            </label>
            <fieldset className="field">
              <legend>Domingos</legend>
              {upcomingSundays(today).map((d) => (
                <label key={d}>
                  <input type="checkbox" name="dates" value={d} />{" "}
                  {dateLabel(d)}
                </label>
              ))}
            </fieldset>
            <label className="field">
              Otra fecha (opcional)
              <input type="date" name="extra" min={today} />
            </label>
            <div>
              <SubmitButton pendingText="Consultando…">
                Consultar a esta formación
              </SubmitButton>
            </div>
          </form>
        </section>
      )}
      <TeamAbsences people={absentPeople} />
      {offeredByDate.size > 0 && (
        <section className="panel" aria-labelledby="offered-title">
          <h2 id="offered-title">Se ofrecieron</h2>
          <p className="muted">
            Personas que marcaron por su cuenta los días en que pueden servir.
            Es un aviso, no una asignación.
          </p>
          {[...offeredByDate.entries()].map(([date, people]) => (
            <div key={date}>
              <h3>{dateLabel(date)}</h3>
              <ul className="member-list">
                {people.map((p) => (
                  <li key={p.person_id} className="home-assignment">
                    <div>
                      <strong>{p.name}</strong>
                      <p className="muted">
                        {p.assigned
                          ? "Asignada"
                          : p.role_name
                            ? `Puede como ${p.role_name}`
                            : "Puede servir"}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </section>
      )}
      {failed ? (
        <p className="notice error" role="alert">
          No se pudieron cargar las respuestas. Las demás pantallas siguen al
          día. <Link href={href(team.teamId)}>Reintentar</Link>
        </p>
      ) : (
        [...byDate.entries()].map(([date, people]) => {
          const count = (a: string) =>
            people.filter((p) => p.answer === a).length;
          return (
            <section
              className="panel"
              key={date}
              aria-labelledby={`fecha-${date}`}
            >
              <h2 id={`fecha-${date}`}>{dateLabel(date)}</h2>
              <p>
                <span className="pill" data-tone="success">
                  <span aria-hidden="true">✓ </span>
                  Disponibles {count("can")}
                </span>{" "}
                <span className="pill" data-tone="pending">
                  Sin responder {count("pending")}
                </span>{" "}
                <span className="pill" data-tone="alert">
                  No disponibles {count("cannot")}
                </span>
              </p>
              <ul className="member-list">
                {people.map((p) => (
                  <li key={p.person_id} className="home-assignment">
                    <div>
                      <strong>{p.name}</strong>
                      {p.role_name && (
                        <p className="muted">Consultada como {p.role_name}</p>
                      )}
                      <p className="muted">
                        {p.assigned
                          ? "Asignada"
                          : p.answer === "can"
                            ? "Disponible · sin puesto"
                            : answerLabel[p.answer]}
                        {p.auto_absence ? " · por ausencia cargada" : ""}
                      </p>
                      {otherTeam.has(`${p.person_id}|${date}`) && (
                        <p className="notice">
                          También sirve en{" "}
                          {otherTeam.get(`${p.person_id}|${date}`)} ese día.
                          Podés asignarla igual indicando un motivo.
                        </p>
                      )}
                    </div>
                    {p.answer === "can" && !p.assigned && p.meeting_id && (
                      <Link
                        className="button button-outline"
                        href={`/cronograma/${p.meeting_id}/personas`}
                      >
                        Asignar
                      </Link>
                    )}
                  </li>
                ))}
              </ul>
              {count("pending") > 0 && (
                <form action={resendAvailability}>
                  <input type="hidden" name="teamId" value={team.teamId} />
                  <input type="hidden" name="date" value={date} />
                  <SubmitButton variant="outline" pendingText="Reenviando…">
                    Reenviar consulta
                  </SubmitButton>
                </form>
              )}
            </section>
          );
        })
      )}
    </>
  );
}
