import { KeepForm } from "@/components/keep-form";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { UserCheck } from "lucide-react";
import { TapList, TapRow } from "@/components/tap-row";
import { SubmitButton } from "@/components/submit-button";
import {
  baseDates,
  firstAskableDay,
  upcomingSundays,
} from "@/lib/availability/dates";
import { dateLabel, weekdayDateLabel } from "@/lib/date-label";
import { absenceRows, groupAbsences } from "@/lib/availability/absences";
import { TeamAbsences } from "@/components/availability/team-absences";
import { AskDaysForm } from "@/components/team/ask-days-form";
import { AskKind } from "@/components/team/ask-kind";
import { dayPosts } from "@/lib/availability/post-warnings";
import { matrixRows } from "@/lib/staffing/coverage";
import { staffing } from "@/lib/staffing/model";
import { resendAvailability } from "@/app/(interno)/disponibilidad/actions";
import { argentinaDate } from "@/lib/schedule-list";
import { requestTeamDays } from "@/components/team/request-days-action";
import type { ApprovedAccess } from "@/lib/staffing/board";
import type { TeamFormation } from "@/lib/formations";
import { readAll } from "@/lib/read-all";

const okMessages: Record<string, string> = {
  consultada: "Consulta enviada. Las respuestas aparecen acá.",
  reenviada: "Recordatorio enviado.",
};
// «reenviada-4»: the reminder says how many people it reached.
function okMessage(ok: string | undefined) {
  const reminded = ok?.match(/^reenviada-(\d{1,3})$/);
  if (reminded) {
    const n = Number(reminded[1]);
    return `Recordatorio enviado a ${n} ${n === 1 ? "persona" : "personas"}.`;
  }
  // «dias-4»: mail 12 went to that many people.
  const asked = ok?.match(/^dias-(\d{1,4})$/);
  if (asked) {
    const n = Number(asked[1]);
    return n === 0
      ? "No hay personas a quienes pedirles los días."
      : `Pedido enviado a ${n} ${n === 1 ? "persona" : "personas"}.`;
  }
  return ok ? okMessages[ok] : undefined;
}
const NO_PERMISSION = "No tenés permiso para consultar a este equipo.";
const NOT_SAVED =
  "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.";
const errorMessages: Record<string, string> = {
  fechas: "Elegí al menos una fecha que no haya pasado.",
  permiso: NO_PERMISSION,
  guardar: NOT_SAVED,
  asignada:
    "Esa persona ya está asignada en esa fecha: no hace falta consultar.",
  noconsultada: "Esa fecha ya no está entre las consultas de esa persona.",
  formacion: "Elegí una formación con personas y al menos una fecha.",
  nadie: "Todas esas personas ya tienen puesto. No hace falta preguntarles.",
  vacia: "Esa formación todavía no tiene personas.",
  "dias-permiso": NO_PERMISSION,
  "dias-guardar": NOT_SAVED,
  "dias-repetido": "Ya les pediste los días de ese mes a este equipo.",
  "dias-mes": "Elegí el mes actual o uno de los próximos.",
};
// This month and the next five, as «2027-01-01» and «Enero de 2027».
function dayMonths(today: string) {
  const [year, month] = today.split("-").map(Number);
  return Array.from({ length: 6 }, (_, i) => {
    const first = new Date(Date.UTC(year, month - 1 + i, 1));
    const label = new Intl.DateTimeFormat("es-AR", {
      month: "long",
      year: "numeric",
      timeZone: "UTC",
    }).format(first);
    return {
      value: first.toISOString().slice(0, 10),
      label: label.charAt(0).toUpperCase() + label.slice(1),
    };
  });
}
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
    // Without an account the person cannot answer: the leader does it for them.
    has_account: z.boolean().default(true),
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
 * Una sola tarjeta pregunta («¿Qué querés preguntar?»: días puntuales, a todo
 * el equipo o a una formación, o un mes entero) y debajo se ve quién puede cada
 * fecha. Consultar no asigna.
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
  day,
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
  /** A day to have chosen from the start: the new one of a meeting that moved. */
  day?: string;
}) {
  const listed = teams.safeParse(
    (await access.client.rpc("list_askable_teams", { p_org: access.orgId }))
      .data,
  );
  const managed = listed.success ? listed.data : [];
  const team = managed.find((t) => t.teamId === teamId) ?? managed[0];
  if (!team) notFound();
  // Each answer goes next to the button that asked for it.
  const code = ok ?? error;
  const aboutDays = Boolean(code?.startsWith("dias-"));
  const aboutReminder = Boolean(code?.match(/^(reenviada|recordar-)/));
  const refusal = error && errorMessages[error.replace(/^recordar-/, "")];
  const answer = (
    <>
      {okMessage(ok) && (
        <p className="notice" role="status">
          {okMessage(ok)}
        </p>
      )}
      {refusal && (
        <p className="notice error" role="alert">
          {refusal}
        </p>
      )}
    </>
  );
  const href = (id: string) =>
    `/mi-area/equipo?tab=disponibilidad&equipo=${id}`;
  const result = await readAll(
    () =>
      access.client.rpc("team_availability", {
        p_team: team.teamId,
        p_dates: null,
      }),
    ["date", "name", "person_id"],
  );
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
    <fieldset className="ask-functions">
      <legend>Para qué función</legend>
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
    </fieldset>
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
  const askFrom = firstAskableDay();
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
    ? baseDates(base.weekdays, askFrom, 6)
    : upcomingSundays(askFrom);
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
  const asked = rows.success ? rows.data : [];
  const ahead = await meetingsAhead(access, today);
  const dayPostMap = await upcomingPosts(access, team.teamId, ahead);
  // By date: the day its meeting went to, or null if it was cancelled.
  const changes = asked.length
    ? await changedDays(access, team.teamId)
    : new Map<string, string | null>();
  const boards = await consultedBoards(
    access,
    team.teamId,
    asked
      .filter(
        (r) =>
          r.answer === "can" &&
          !r.assigned &&
          r.meeting_id &&
          !changes.has(r.date),
      )
      .map((r) => r.meeting_id as string),
  );
  // Whoever has a post that day never sees the question. Read only when it is
  // going to be said: before asking a formation, or in place of «Sin responder».
  const [placed, me] = await Promise.all([
    wholeTeam.length > 0 ||
    asked.some((r) => r.assigned && r.answer === "pending")
      ? placedPeople(access, team.teamId)
      : new Map<string, Map<string, string | null>>(),
    wholeTeam.length > 0 ? ownPerson(access) : null,
  ]);
  const askSource = {
    people: [...askPeople.entries()].map(([id, p]) => ({
      id,
      roles: p.roles,
    })),
  };
  const formationAsk = {
    // Whoever sends the question is not asked it.
    members: Object.fromEntries(
      wholeTeam.map((f) => [
        f.id,
        f.members
          .filter((m) => m.personId !== me)
          .map((m) => ({ id: m.personId, name: m.name, role: m.roleName })),
      ]),
    ),
    placed: Object.fromEntries(
      [...placed].map(([date, people]) => [date, [...people.keys()]]),
    ),
    settled: Object.fromEntries(
      [...placed.keys()].map((date) => [
        date,
        [
          ...(byDate.get(date) ?? [])
            .filter((r) => r.answer !== "pending")
            .map((r) => r.person_id),
          ...absentPeople
            .filter((p) => p.ranges.some((x) => x.from <= date && date <= x.to))
            .map((p) => p.personId),
        ],
      ]),
    ),
  };
  const firstDay =
    day && /^\d{4}-\d{2}-\d{2}$/.test(day) && day >= askFrom ? day : undefined;
  // With a consultation out, what came back goes first and asking is folded.
  const sent = byDate.size > 0;
  const aboutAsk = Boolean(code) && !aboutDays && !aboutReminder;
  const askCard = (
    <section
      className="panel ask-card"
      id="preguntar"
      aria-labelledby="ask-title"
    >
      <h2 id="ask-title">¿Qué querés preguntar?</h2>
      <AskKind
        key={firstDay ?? ""}
        month={aboutDays && !firstDay}
        labelledBy="ask-title"
      />
      <div data-kind="dias">
        {usableBases.length > 0 && (
          <nav aria-label="Fechas de">
            <p className="muted">¿Para qué reunión?</p>
            <div className="filter-pills filter-pills-wrap">
              {sources.map((x) => (
                <Link
                  key={x.id ?? "domingos"}
                  aria-current={x.id === base?.id ? "true" : undefined}
                  href={
                    x.id
                      ? `${href(team.teamId)}&desde=${x.id}`
                      : href(team.teamId)
                  }
                >
                  {x.label}
                </Link>
              ))}
            </div>
          </nav>
        )}
        {base && <p className="muted">Consultar no crea la reunión.</p>}
        <AskDaysForm
          key={`${team.teamId}|${base?.id ?? "domingos"}|${firstDay ?? ""}`}
          teamId={team.teamId}
          baseId={base?.id}
          days={days}
          today={askFrom}
          initial={base ? undefined : firstDay}
          formations={wholeTeam.map((f) => ({
            id: f.id,
            label: `${f.name} · ${f.members.length} ${f.members.length === 1 ? "persona" : "personas"}`,
          }))}
          ask={formationAsk}
          people={askSource}
          posts={dayPostMap}
          functionPicks={hasPicks ? functionPicks : undefined}
        />
        {/* Once sent, «acá» is the list right under this card. */}
        {aboutAsk && (error || !sent || failed) && answer}
      </div>
      <div data-kind="mes" id="pedir-dias">
        <p className="muted">Cada persona marca qué días puede servir.</p>
        <KeepForm action={requestTeamDays} className="field-grid">
          <input type="hidden" name="teamId" value={team.teamId} />
          <label className="field">
            Mes
            <select
              name="month"
              required
              defaultValue={dayMonths(today)[1].value}
            >
              {dayMonths(today).map((m) => (
                <option key={m.value} value={m.value}>
                  {m.label}
                </option>
              ))}
            </select>
          </label>
          <SubmitButton pendingText="Enviando…">Pedir días</SubmitButton>
        </KeepForm>
        {aboutDays && answer}
      </div>
    </section>
  );
  const offeredNote = (
    <>
      <p className="muted">
        Se ofrecieron por su cuenta. No es una asignación.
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
                      ? "Con puesto"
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
    </>
  );
  const offeredPeople = [...offeredByDate.values()].reduce(
    (total, people) => total + people.length,
    0,
  );
  const offered =
    offeredByDate.size === 0 ? null : sent ? (
      <details className="panel">
        <summary>{`Se ofrecieron · ${offeredPeople}`}</summary>
        {offeredNote}
      </details>
    ) : (
      <section className="panel" aria-labelledby="offered-title">
        <h2 id="offered-title">Se ofrecieron</h2>
        {offeredNote}
      </section>
    );
  // Opens the first date that still needs something: one that moved and was not
  // asked again, or else the first whose meeting stands.
  const dates = [...byDate.keys()];
  const openDate =
    dates.find((d) => {
      const to = changes.get(d);
      return !!to && !byDate.has(to);
    }) ??
    dates.find((d) => !changes.has(d)) ??
    dates[0];
  const results = failed ? (
    <p className="notice error" role="alert">
      No se pudieron cargar las respuestas. Las demás pantallas siguen al día.{" "}
      <Link href={href(team.teamId)}>Reintentar</Link>
    </p>
  ) : (
    <div className="fold-list availability-dates">
      {[...byDate.entries()].map(([date, people]) => {
        const change = changes.has(date);
        const movedTo = changes.get(date);
        // Whoever has a post never saw the question: it is not an answer missing.
        const inPost = people.filter(
          (p) => p.assigned && p.answer === "pending",
        );
        const by = (a: string) =>
          people.filter((p) => p.answer === a && !inPost.includes(p));
        const can = by("can");
        const line = (answer: "pending" | "cannot") =>
          by(answer)
            .map((p) => {
              const notes = [
                p.auto_absence && "ausencia cargada",
                p.assigned && "con puesto",
                otherTeam.has(`${p.person_id}|${date}`) &&
                  `sirve en ${otherTeam.get(`${p.person_id}|${date}`)}`,
              ].filter(Boolean);
              return notes.length ? `${p.name} (${notes.join(", ")})` : p.name;
            })
            .join(", ");
        const counts = [
          {
            tone: "ok",
            sign: "✓",
            n: can.length,
            one: "puede",
            many: "pueden",
          },
          {
            tone: "warn",
            sign: "?",
            n: by("pending").length,
            one: "sin responder",
            many: "sin responder",
          },
          {
            tone: "bad",
            sign: "✕",
            n: by("cannot").length,
            one: "no puede",
            many: "no pueden",
          },
          {
            tone: "neutral",
            sign: <UserCheck size={14} />,
            n: inPost.length,
            one: "con puesto",
            many: "con puesto",
          },
        ].filter((c) => c.n > 0);
        return (
          <details
            key={date}
            className="fold-row"
            name="fecha"
            open={date === openDate}
          >
            <summary id={`fecha-${date}`}>
              <strong>{weekdayDateLabel(date)}</strong>
              {change && (
                <small>
                  {!movedTo
                    ? "Reunión cancelada. No hace falta."
                    : byDate.has(movedTo)
                      ? "Cambió el día."
                      : "Cambió el día. Todavía no preguntaste."}
                </small>
              )}
              <span className="availability-counts" hidden={change}>
                {counts.map((c) => (
                  <span key={c.tone} className="st" data-tone={c.tone}>
                    <span aria-hidden="true">
                      {c.sign} {c.n}
                    </span>
                    <span className="sr-only">
                      {`${c.n} ${c.n === 1 ? c.one : c.many}`}
                    </span>
                  </span>
                ))}
              </span>
            </summary>
            <div className="availability-answers">
              {movedTo && (
                <div>
                  <p>Ahora es el {weekdayDateLabel(movedTo)}.</p>
                  {!byDate.has(movedTo) && movedTo >= askFrom && (
                    <Link
                      className="button button-outline"
                      href={`${href(team.teamId)}&dia=${movedTo}#preguntar`}
                    >
                      Preguntar quién puede
                    </Link>
                  )}
                </div>
              )}
              {can.length > 0 && (
                <div>
                  <h3>Pueden</h3>
                  <ul className="member-list">
                    {can.map((p) => {
                      // The linked meeting's posts for the asked function;
                      // unknown (no access, failed read) claims nothing.
                      const waiting = !p.assigned && !change;
                      const read = p.meeting_id
                        ? boards.get(p.meeting_id)
                        : undefined;
                      const open = read && !read.closed ? read : null;
                      const free = !!open?.positions.some(
                        (post) =>
                          (!p.role_name || post.role === p.role_name) &&
                          (!post.assignment ||
                            post.assignment.status === "unavailable"),
                      );
                      return (
                        <li key={p.person_id} className="home-assignment">
                          <div>
                            <strong>{p.name}</strong>
                            <p className="muted">
                              {p.role_name
                                ? `${p.role_name} · ${p.assigned ? "con puesto" : "sin puesto"}`
                                : p.assigned
                                  ? "Con puesto"
                                  : "Sin puesto"}
                            </p>
                            {waiting && (!p.meeting_id || (open && !free)) && (
                              <p className="muted">
                                Falta el puesto. Lo crea Coordinación.
                              </p>
                            )}
                            {otherTeam.has(`${p.person_id}|${date}`) && (
                              <p className="notice">
                                También sirve en{" "}
                                {otherTeam.get(`${p.person_id}|${date}`)} ese
                                día. Podés asignar igual, con un motivo.
                              </p>
                            )}
                          </div>
                          {waiting && open && (free || open.configure) && (
                            <Link
                              className="button button-outline"
                              href={`/cronograma/${p.meeting_id}/personas`}
                            >
                              {free ? "Asignar" : "Agregar puesto"}
                            </Link>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              {inPost.length > 0 && (
                <div>
                  <h3>Con puesto</h3>
                  <p>
                    {inPost
                      .map((p) => {
                        const role = placed.get(date)?.get(p.person_id);
                        return role ? `${p.name} (${role})` : p.name;
                      })
                      .join(", ")}
                  </p>
                </div>
              )}
              {by("pending").length > 0 && (
                <div>
                  <h3>Sin responder</h3>
                  <p>{line("pending")}</p>
                </div>
              )}
              {by("cannot").length > 0 && (
                <div>
                  <h3>No pueden</h3>
                  <p>{line("cannot")}</p>
                </div>
              )}
            </div>
          </details>
        );
      })}
    </div>
  );
  // One reminder for everybody still missing who can answer on their own; the
  // people without an account are the leader's to answer for.
  const missing = asked.filter(
    (r) => r.answer === "pending" && !r.assigned && !changes.has(r.date),
  );
  const remindable = missing.filter((r) => r.has_account);
  const missingNames = [
    ...new Map(remindable.map((r) => [r.person_id, r.name])).values(),
  ];
  // Whoever sees this block may load their days: it takes the same «plan» or
  // «assign on this team» that asking the team does.
  const noAccount = new Map(
    missing.filter((r) => !r.has_account).map((r) => [r.person_id, r.name]),
  );
  // The list goes under the row of the reminder, never inside it: it is a row of
  // one text and one button.
  const reminder = missing.length > 0 && (
    <>
      {missingNames.length > 0 && (
        <form action={resendAvailability} className="availability-reminder">
          <input type="hidden" name="teamId" value={team.teamId} />
          {[...new Set(remindable.map((r) => r.date))].map((d) => (
            <input key={d} type="hidden" name="date" value={d} />
          ))}
          <input type="hidden" name="reached" value={missingNames.length} />
          <p>
            {missingNames.length > 3
              ? `Faltan responder ${missingNames.length} personas`
              : `${missingNames.length === 1 ? "Falta" : "Faltan"} responder: ${missingNames.join(", ")}`}
          </p>
          <SubmitButton variant="outline" pendingText="Enviando…">
            Recordarles
          </SubmitButton>
        </form>
      )}
      {noAccount.size > 0 && (
        <>
          <p className="muted">Sin cuenta, cargá vos sus días:</p>
          <TapList>
            {[...noAccount].map(([id, name]) => (
              <TapRow
                key={id}
                href={`/disponibilidad?persona=${id}`}
                title={name}
              />
            ))}
          </TapList>
        </>
      )}
    </>
  );
  return (
    <>
      {!titled && <h2>Disponibilidad de {team.name}</h2>}
      {managed.length > 1 && (
        <nav className="filter-pills filter-pills-wrap" aria-label="Equipos">
          {managed.map((t) => (
            <Link
              key={t.teamId}
              aria-current={t.teamId === team.teamId ? "page" : undefined}
              href={href(t.teamId)}
            >
              {t.teamId === programTeamId ? "Coordinación" : t.name}
            </Link>
          ))}
        </nav>
      )}
      {sent && !failed ? (
        <>
          <details
            className="ask-fold"
            // A link to a panel inside opens it before the script runs.
            suppressHydrationWarning
            open={!!base || !!firstDay || aboutDays || (aboutAsk && !!refusal)}
          >
            <summary>Preguntar por más días</summary>
            {askCard}
          </details>
          {aboutAsk && !error && answer}
          {results}
          {reminder}
          {aboutReminder && answer}
          <TeamAbsences people={absentPeople} />
          {offered}
        </>
      ) : (
        <>
          {askCard}
          {aboutReminder && answer}
          <TeamAbsences people={absentPeople} />
          {offered}
          {results}
        </>
      )}
    </>
  );
}

type MeetingAhead = { id: string; date: string; status: string };

/** Every meeting from today on, also the cancelled ones; unread is none. */
async function meetingsAhead(
  access: ApprovedAccess,
  today: string,
): Promise<MeetingAhead[]> {
  const listed = z
    .array(z.object({ id: z.uuid(), date: z.string(), status: z.string() }))
    .safeParse(
      (
        await access.client
          .from("meeting_list")
          .select("id,date,status")
          .eq("org_id", access.orgId)
          .gte("date", today)
          .order("date")
          .limit(100)
      ).data,
    );
  return listed.data ?? [];
}

/** The person this account is, to leave them out of who gets asked. */
async function ownPerson(access: ApprovedAccess) {
  const { data } = await access.client
    .from("profiles")
    .select("person_id")
    .eq("org_id", access.orgId)
    .eq("user_id", access.user.id)
    .maybeSingle();
  return (data?.person_id as string | null | undefined) ?? null;
}

const dayPostRows = z.array(
  z.object({
    person_id: z.uuid(),
    date: z.string(),
    role_name: z.string().nullable(),
  }),
);

/**
 * Per date, who already has a post or an activity with the team, and as what,
 * drafts included. The same rule that leaves them out of the question. A
 * complement: unread claims nothing.
 */
async function placedPeople(access: ApprovedAccess, teamId: string) {
  const days = new Map<string, Map<string, string | null>>();
  const read = dayPostRows.safeParse(
    (
      await readAll(
        () =>
          access.client.rpc("team_day_posts", {
            p_team: teamId,
            p_dates: null,
          }),
        ["date", "person_id", "role_name"],
      )
    ).data,
  );
  for (const row of read.data ?? []) {
    const people = days.get(row.date) ?? new Map<string, string | null>();
    const roles = [people.get(row.person_id), row.role_name].filter(Boolean);
    people.set(row.person_id, roles.join(" y ") || null);
    days.set(row.date, people);
  }
  return days;
}

const askedDays = z.array(
  z.object({
    date: z.string(),
    change: z.enum(["cancelled", "moved"]),
    moved_to: z.string().nullable(),
  }),
);

/** The asked days that ask no more, and where their meeting went. */
async function changedDays(access: ApprovedAccess, teamId: string) {
  const read = askedDays.safeParse(
    (await access.client.rpc("team_asked_days", { p_team: teamId })).data,
  );
  return new Map((read.data ?? []).map((d) => [d.date, d.moved_to]));
}

/** Posts per date of the meetings ahead. A complement: unread means no warning. */
async function upcomingPosts(
  access: ApprovedAccess,
  teamId: string,
  ahead: MeetingAhead[],
) {
  const rehearsals = z
    .array(z.object({ id: z.uuid() }))
    .safeParse(
      (
        await readAll(
          () =>
            access.client
              .from("meetings")
              .select("id")
              .eq("org_id", access.orgId)
              .not("owner_team_id", "is", null),
          ["id"],
        )
      ).data,
    );
  // A rehearsal does not take the answers of that day.
  const skip = new Set((rehearsals.data ?? []).map((m) => m.id));
  let meetings = ahead.filter(
    (m) =>
      !skip.has(m.id) && m.status !== "finished" && m.status !== "cancelled",
  );
  // The coverage read takes up to 42 days; four reads cover about six months,
  // and nothing is said about meetings beyond them.
  const rows: z.infer<typeof matrixRows> = [];
  let covered: typeof meetings = [];
  for (let i = 0; i < 4 && meetings.length > 0; i++) {
    const from = meetings[0].date;
    const end = new Date(`${from}T00:00:00Z`);
    end.setUTCDate(end.getUTCDate() + 42);
    const to = end.toISOString().slice(0, 10);
    const read = await access.client.rpc("coverage_matrix", {
      p_org: access.orgId,
      p_from: from,
      p_to: to,
    });
    const parsed = matrixRows.safeParse(read.data);
    if (read.error || !parsed.success) break;
    rows.push(...parsed.data);
    covered = covered.concat(meetings.filter((m) => m.date < to));
    meetings = meetings.filter((m) => m.date >= to);
  }
  return dayPosts(covered, rows, teamId);
}

/** The team's posts in each consulted meeting, read as «Personas» reads them. */
async function consultedBoards(
  access: ApprovedAccess,
  teamId: string,
  meetingIds: string[],
) {
  const boards = await Promise.all(
    [...new Set(meetingIds)].map(async (id) => {
      const read = await access.client.rpc("get_meeting_staffing", {
        p_meeting: id,
      });
      const view = staffing.safeParse(read.data);
      const team = view.data?.teams.find((t) => t.id === teamId);
      return view.success && team
        ? ([id, { ...team, closed: view.data.closed }] as const)
        : null;
    }),
  );
  return new Map(boards.filter((entry) => entry !== null));
}
