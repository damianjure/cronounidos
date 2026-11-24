import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import {
  answerLabel,
  baseDates,
  upcomingSundays,
} from "@/lib/availability/dates";
import { dateLabel } from "@/lib/date-label";
import {
  requestAvailability,
  requestAvailabilityFromBase,
  resendAvailability,
} from "../actions";
import { argentinaDate } from "@/lib/schedule-list";
export const metadata = { title: "Disponibilidad del equipo" };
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
export default async function TeamAvailability({
  searchParams,
}: {
  searchParams: Promise<{ equipo?: string; ok?: string; error?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  const listed = teams.safeParse(
    (await access.client.rpc("list_askable_teams", { p_org: access.orgId }))
      .data,
  );
  const managed = listed.success ? listed.data : [];
  const team = managed.find((t) => t.teamId === query.equipo) ?? managed[0];
  if (!team) notFound();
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
  // Each person with the functions they have here: the form asks for the
  // primary one unless the leader picks another.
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
    <fieldset className="field">
      <legend>Para qué función</legend>
      {[...askPeople.entries()]
        .filter(([, p]) => p.roles.length > 0)
        .map(([id, p]) => (
          <label key={id}>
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
    </fieldset>
  );
  const hasPicks = [...askPeople.values()].some((p) => p.roles.length > 0);
  // Days people offered on their own. A complement: if it fails the rest stays.
  const offeredRows = offeredBoard.safeParse(
    (await access.client.rpc("team_offered_days", { p_team: team.teamId }))
      .data,
  );
  const offeredByDate = new Map<string, z.infer<typeof offeredBoard>>();
  for (const o of offeredRows.success ? offeredRows.data : [])
    offeredByDate.set(o.day, [...(offeredByDate.get(o.day) ?? []), o]);
  const today = argentinaDate();
  // Habitual bases (general or this team's): asking from one creates no meeting.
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
  const byDate = new Map<string, z.infer<typeof board>>();
  for (const r of rows.success ? rows.data : [])
    byDate.set(r.date, [...(byDate.get(r.date) ?? []), r]);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Disponibilidad de {team.name}</h1>
          <p className="muted">
            Consultá varias fechas y mirá quién puede cada una antes de armar el
            equipo. «Disponible» no es una asignación.
          </p>
        </div>
      </div>
      {managed.length > 1 && (
        <nav className="editor-toolbar" aria-label="Equipo">
          {managed.map((t) => (
            <Link
              key={t.teamId}
              className={`button ${t.teamId === team.teamId ? "" : "button-outline"}`}
              aria-current={t.teamId === team.teamId ? "page" : undefined}
              href={`/disponibilidad/equipo?equipo=${t.teamId}`}
            >
              {t.name}
            </Link>
          ))}
        </nav>
      )}
      {query.ok && okMessages[query.ok] && (
        <p className="notice" role="status">
          {okMessages[query.ok]}
        </p>
      )}
      {query.error && errorMessages[query.error] && (
        <p className="notice error" role="alert">
          {errorMessages[query.error]}
        </p>
      )}
      <section className="panel" aria-labelledby="ask-title">
        <h2 id="ask-title">Consultar fechas</h2>
        <form action={requestAvailability} className="field-grid">
          <input type="hidden" name="teamId" value={team.teamId} />
          <fieldset className="field">
            <legend>Domingos</legend>
            {upcomingSundays(today).map((d) => (
              <label key={d}>
                <input type="checkbox" name="dates" value={d} /> {dateLabel(d)}
              </label>
            ))}
          </fieldset>
          <label className="field">
            Otra fecha (opcional)
            <input type="date" name="extra" min={today} />
          </label>
          {hasPicks && functionPicks}
          <div>
            <SubmitButton pendingText="Consultando…">
              Consultar a todo el equipo
            </SubmitButton>
          </div>
        </form>
      </section>
      {usableBases.length > 0 && (
        <section className="panel" aria-labelledby="base-title">
          <h2 id="base-title">Consultar desde una reunión habitual</h2>
          <p className="muted">
            Consultar no crea reuniones ni borradores: las respuestas se
            vinculan cuando una persona autorizada crea la reunión.
          </p>
          {usableBases.map((b) => (
            <form
              key={b.id}
              action={requestAvailabilityFromBase}
              className="field-grid"
            >
              <input type="hidden" name="teamId" value={team.teamId} />
              <input type="hidden" name="baseId" value={b.id} />
              <fieldset className="field">
                <legend>
                  {b.name} · {b.start_local_time.slice(0, 5)}
                </legend>
                {baseDates(b.weekdays, today, 6).map((d) => (
                  <label key={d}>
                    <input type="checkbox" name="dates" value={d} />{" "}
                    {dateLabel(d)}
                  </label>
                ))}
              </fieldset>
              {hasPicks && functionPicks}
              <div>
                <SubmitButton pendingText="Consultando…">
                  Consultar a todo el equipo
                </SubmitButton>
              </div>
            </form>
          ))}
        </section>
      )}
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
          día.{" "}
          <Link href={`/disponibilidad/equipo?equipo=${team.teamId}`}>
            Reintentar
          </Link>
        </p>
      ) : byDate.size === 0 ? (
        <p className="muted">Todavía no consultaste ninguna fecha.</p>
      ) : (
        [...byDate.entries()].map(([date, people]) => {
          const count = (a: string) =>
            people.filter((p) => p.answer === a).length;
          return (
            <section
              className="panel"
              key={date}
              aria-labelledby={`fecha-${date}`}
              style={{ marginTop: 20 }}
            >
              <h2 id={`fecha-${date}`}>{dateLabel(date)}</h2>
              <p>
                <span className="pill">Disponibles {count("can")}</span>{" "}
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
                        href={`/cronograma/${p.meeting_id}/puestos`}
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
