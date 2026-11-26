import { StatusPill } from "@/components/status-pill";
import { FlashToast } from "@/components/flash-toast";
import { AddDaysForm } from "@/components/availability/add-days-form";
import { AvailabilityCalendar } from "@/components/availability/availability-calendar";
import { markedDays } from "@/lib/availability/calendar";
import { RequiredLabel } from "@/components/ui/required";
import Link from "next/link";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { rangeLabel } from "@/lib/availability/model";
import { upcomingSundays } from "@/lib/availability/dates";
import { linkRequestWhatsappUrl } from "@/lib/share";
import {
  acceptOwnPersonSuggestion,
  createOwnPerson,
  linkOwnPerson,
  removeUnavailability,
  offerDays,
  removeOfferedDay,
  respondAvailability,
} from "@/app/(interno)/disponibilidad/actions";
import { dateLabel, timeLabel } from "@/lib/date-label";
import { argentinaDate } from "@/lib/schedule-list";
const okMessages: Record<string, string> = {
  agregado: "Días guardados. Coordinación los verá al asignar.",
  ofrecidos: "Listo. Quienes planifican verán que podés esos días.",
  quitado: "Días quitados.",
  vinculado: "Cuenta vinculada a tu persona.",
  respuesta: "Respuesta guardada.",
};
const errorMessages: Record<string, string> = {
  rango:
    "Revisá las fechas: la final no puede ser anterior a la inicial, hasta 180 días por vez y no en el pasado.",
  permiso: "No tenés permiso para cargar la disponibilidad de esta persona.",
  guardar: "No se pudo guardar. Intentá de nuevo.",
  datos: "Elegí una persona de la lista.",
  vincular: "No se pudo vincular la cuenta. Intentá de nuevo.",
  crear: "No se pudo crear tu persona. Intentá de nuevo.",
  crear_ambiguous:
    "Tu cuenta está aprobada en más de una organización: no podemos elegir por vos. Pedile a Admin que la vincule.",
  crear_suggestion:
    "Ya hay una persona con tu correo verificado en el directorio. Confirmá el vínculo sugerido en lugar de crear otra.",
  crear_not_approved:
    "Tu cuenta todavía no está aprobada, así que no se puede crear tu persona.",
  crear_no_profile: "No encontramos tu perfil. Cerrá sesión y volvé a entrar.",
  crear_needs_name:
    "Falta tu nombre en el perfil. Completalo en «Completá tus datos» y volvé acá.",
  asignada:
    "Ya te asignaron en esa fecha. Hablá con quien asigna para cambiar tu respuesta.",
  noconsultada: "Esa fecha ya no está en tus consultas.",
};
const requestRows = z.array(
  z.object({
    team_id: z.uuid(),
    team_name: z.string(),
    date: z.string(),
    answer: z.enum(["can", "cannot", "pending"]),
    auto_absence: z.boolean(),
    responded_at: z.string().nullable(),
    role_name: z.string().nullish(),
  }),
);
const rows = z.array(
  z.object({
    id: z.uuid(),
    person_id: z.uuid(),
    starts_on: z.string(),
    ends_on: z.string(),
    note: z.string().nullable(),
  }),
);
const offeredRows = z.array(
  z.object({ id: z.uuid(), person_id: z.uuid(), day: z.string() }),
);
const personSuggestion = z
  .object({
    orgId: z.uuid(),
    personId: z.uuid(),
    name: z.string().trim().min(1),
    source: z.enum(["invitation", "contact_email"]),
  })
  .nullable();

export type AvailabilityQuery = {
  persona?: string;
  ok?: string;
  error?: string;
  t?: string;
};
type ApprovedAccess = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;

/**
 * Availability content, shared by «Respuestas» (embedded: its own heading and
 * tab bar frame it) and the legacy /disponibilidad route (managing the days of
 * another person, ?persona=).
 */
export async function AvailabilityView({
  access,
  query,
  embedded = false,
}: {
  access: ApprovedAccess;
  query: AvailabilityQuery;
  embedded?: boolean;
}) {
  const own = await access.client
    .from("profiles")
    .select("person_id,display_name")
    .eq("user_id", access.user.id)
    .maybeSingle();
  const requested = z.uuid().safeParse(query.persona);
  let ownPerson = own.data?.person_id as string | null | undefined;
  if (!ownPerson && !requested.success) {
    // An approved account without a person gets its own one, so the page is
    // never an empty «elegí una persona» dead end. A failure falls back below.
    const ensured = await access.client.rpc("ensure_my_person");
    const parsed = z
      .object({ linked: z.literal(true), personId: z.uuid() })
      .safeParse(ensured.data);
    if (!ensured.error && parsed.success) ownPerson = parsed.data.personId;
  }
  const personId = requested.success ? requested.data : ownPerson;
  const mine = !!personId && personId === ownPerson;
  if (!personId) {
    const suggested = await access.client.rpc("my_person_suggestion");
    const parsedSuggestion = personSuggestion.safeParse(suggested.data);
    const suggestionError = !!suggested.error || !parsedSuggestion.success;
    const suggestion =
      !suggestionError && parsedSuggestion.success
        ? parsedSuggestion.data
        : null;
    const admin = await access.client.rpc("has_permission", {
      p_org: access.orgId,
      p_permission: "administer",
      p_team: null,
    });
    const isAdmin = !admin.error && !!admin.data;
    const directory = isAdmin
      ? await access.client
          .from("people")
          .select("id,first_name,last_name")
          .eq("org_id", access.orgId)
          .order("first_name")
      : null;
    const directoryEmpty =
      !!directory && !directory.error && (directory.data?.length ?? 0) === 0;
    return (
      <>
        {!embedded && <h1>Disponibilidad</h1>}
        <p className="notice">
          Tu cuenta todavía no está vinculada a una persona del directorio.
        </p>
        {query.error && errorMessages[query.error] && (
          <p className="notice error" role="alert">
            {errorMessages[query.error]}
          </p>
        )}
        {suggestionError && (
          <p className="notice error" role="alert">
            No se pudo consultar el vínculo sugerido. Volvé a intentar.
          </p>
        )}
        {suggestion && (
          <section className="panel" aria-labelledby="suggested-link-title">
            <h2 id="suggested-link-title">Vincular tu cuenta</h2>
            <p>
              Encontramos a <strong>{suggestion.name}</strong> en el directorio
              con tu correo verificado. Confirmá si sos vos.
            </p>
            <p className="muted">
              Vincular tu cuenta no agrega permisos ni te suma a equipos.
            </p>
            <form action={acceptOwnPersonSuggestion}>
              <SubmitButton pendingText="Vinculando…">
                Confirmar vínculo
              </SubmitButton>
            </form>
          </section>
        )}
        {isAdmin && directoryEmpty && !suggestion ? (
          <section className="panel" aria-labelledby="create-self-title">
            <h2 id="create-self-title">Todavía no hay personas cargadas</h2>
            <p>
              Creá tu persona en el directorio con tu nombre y tu cuenta queda
              vinculada. No suma permisos ni te agrega a equipos.
            </p>
            <form action={createOwnPerson}>
              <SubmitButton pendingText="Creando…">
                Crear mi persona
              </SubmitButton>
            </form>
          </section>
        ) : isAdmin ? (
          <section className="panel" aria-labelledby="link-self-title">
            <h2 id="link-self-title">
              {suggestion ? "Elegir otra persona" : "Vincular tu cuenta"}
            </h2>
            <form action={linkOwnPerson} className="field-grid">
              <label className="field">
                <RequiredLabel>Tu persona en el directorio</RequiredLabel>
                <select name="personId" required defaultValue="">
                  <option value="" disabled>
                    Elegí una persona
                  </option>
                  {directory?.data?.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name} {p.last_name}
                    </option>
                  ))}
                </select>
              </label>
              <div>
                <SubmitButton>Vincularme</SubmitButton>
              </div>
            </form>
          </section>
        ) : (
          <section className="panel" aria-labelledby="request-link-title">
            <h2 id="request-link-title">
              Vinculá tu cuenta para registrar disponibilidad
            </h2>
            <p>
              Si no encontrás tu nombre o necesitás ayuda, consultá con
              administración.
            </p>
            <a
              className="button button-outline"
              href={linkRequestWhatsappUrl(
                (own.data?.display_name as string | null | undefined) ?? "",
              )}
              target="_blank"
              rel="noopener noreferrer"
            >
              Pedir vínculo
            </a>
            <p className="muted">
              Se abre WhatsApp con el mensaje escrito; elegí a quién enviarlo.
            </p>
          </section>
        )}
      </>
    );
  }
  const [listed, person] = await Promise.all([
    access.client.rpc("list_unavailability", { p_person: personId }),
    access.client
      .from("people")
      .select("first_name,last_name")
      .eq("id", personId)
      .maybeSingle(),
  ]);
  const days = rows.safeParse(listed.data);
  if (listed.error || !days.success)
    throw new Error("No se pudo cargar la disponibilidad.");
  const offeredRead = await access.client.rpc("list_offered_days", {
    p_person: personId,
  });
  const offered = offeredRows.safeParse(offeredRead.data);
  const offeredFailed = !!offeredRead.error || !offered.success;
  const offeredByDay = new Set(
    offered.success ? offered.data.map((o) => o.day) : [],
  );
  const askable = mine
    ? await access.client.rpc("list_askable_teams", { p_org: access.orgId })
    : null;
  const canAsk = Array.isArray(askable?.data) && askable.data.length > 0;
  const asked = mine
    ? await access.client.rpc("list_my_availability_requests")
    : null;
  const requests = asked ? requestRows.safeParse(asked.data) : null;
  const requestsFailed = !!asked && (!!asked.error || !requests?.success);
  const pendingCount = (requests?.data ?? []).filter(
    (r) => r.answer === "pending" && !r.auto_absence,
  ).length;
  const pendingRows = (requests?.data ?? []).filter(
    (r) => r.answer === "pending" && !r.auto_absence,
  );
  const answeredRows = (requests?.data ?? []).filter(
    (r) => r.answer !== "pending" || r.auto_absence,
  );
  const name = person.data
    ? `${person.data.first_name} ${person.data.last_name}`
    : null;
  const today = argentinaDate();
  return (
    <>
      {!embedded && (
        <div className="page-heading">
          <div>
            <h1>
              {mine
                ? "Disponibilidad"
                : `Disponibilidad${name ? ` de ${name}` : ""}`}
            </h1>
            <p className="muted">
              {mine
                ? "Marcá los días en que podés servir. Si hay alguno en que no podés, cargalo aparte. Quien planifica lo verá antes de asignarte."
                : "Días en que esta persona puede servir y días en que no. Quien planifica lo verá antes de asignarla."}
            </p>
          </div>
        </div>
      )}
      {(query.ok === "agregado" || query.ok === "quitado") && (
        <FlashToast
          message="Disponibilidad actualizada"
          description={okMessages[query.ok]}
        />
      )}
      {query.ok &&
        query.ok !== "agregado" &&
        query.ok !== "quitado" &&
        okMessages[query.ok] && (
          <p className="notice" role="status">
            {okMessages[query.ok]}
          </p>
        )}
      {query.error && errorMessages[query.error] && (
        <p className="notice error" role="alert">
          {errorMessages[query.error]}
        </p>
      )}
      {canAsk && (
        <p className="page-action">
          <Link className="button button-outline" href="/disponibilidad/equipo">
            Consultar disponibilidad de mi equipo
          </Link>
        </p>
      )}
      {mine && (requestsFailed || !!requests?.data?.length) && (
        <section className="panel" aria-labelledby="asked-title">
          <h2 id="asked-title">¿Podés servir en estas fechas?</h2>
          {!requestsFailed && (
            <p>
              <StatusPill
                tone={pendingCount > 0 ? "warn" : "ok"}
                icon={pendingCount > 0 ? "clock" : "check"}
              >
                {pendingCount > 0
                  ? `${pendingCount} por responder`
                  : "Todo respondido"}
              </StatusPill>
            </p>
          )}
          {requestsFailed ? (
            <p className="notice error" role="alert">
              No se pudieron cargar tus consultas. Volvé a intentar.
            </p>
          ) : (
            <>
              {pendingRows.length > 0 && (
                <ul className="member-list">
                  {pendingRows.map((r) => (
                    <li
                      key={`${r.team_id}-${r.date}`}
                      className="home-assignment"
                    >
                      <div>
                        <strong>{dateLabel(r.date)}</strong>
                        <p className="muted">
                          {r.team_name}
                          {r.role_name ? ` · como ${r.role_name}` : ""}
                        </p>
                      </div>
                      <form action={respondAvailability}>
                        <input type="hidden" name="teamId" value={r.team_id} />
                        <input type="hidden" name="date" value={r.date} />
                        <SubmitButton
                          name="response"
                          value="can"
                          variant="outline"
                          pendingText="Guardando…"
                        >
                          Disponible
                        </SubmitButton>{" "}
                        <SubmitButton
                          name="response"
                          value="cannot"
                          variant="outline"
                          pendingText="Guardando…"
                        >
                          No disponible
                        </SubmitButton>
                      </form>
                    </li>
                  ))}
                </ul>
              )}
              {answeredRows.length > 0 && (
                <>
                  <h3>Ya enviadas</h3>
                  <ul className="member-list">
                    {answeredRows.map((r) => (
                      <li
                        key={`${r.team_id}-${r.date}`}
                        className="home-assignment"
                      >
                        <div>
                          <strong>{dateLabel(r.date)}</strong>
                          <p className="muted">
                            {r.team_name}
                            {r.role_name ? ` · como ${r.role_name}` : ""}
                            {r.auto_absence
                              ? " · Por tu ausencia cargada"
                              : r.responded_at
                                ? ` · Respuesta guardada · ${timeLabel(
                                    r.responded_at,
                                    "America/Argentina/Buenos_Aires",
                                  )}`
                                : ""}
                          </p>
                        </div>
                        {r.answer === "can" && !r.auto_absence ? (
                          <StatusPill tone="ok" icon="check">
                            Disponible
                          </StatusPill>
                        ) : (
                          <StatusPill tone="bad" icon="alert">
                            No disponible
                          </StatusPill>
                        )}
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </>
          )}
        </section>
      )}
      <section aria-labelledby="offer-days-title">
        <h2 id="offer-days-title">Días que puedo servir</h2>
        <p className="muted">
          Un día sin marcar no quiere decir que no puedas: solo que todavía no
          avisaste.
        </p>
        {offeredFailed && (
          <p className="notice error" role="alert">
            No se pudieron cargar tus días. Volvé a intentar.
          </p>
        )}
        <form action={offerDays} className="field-grid">
          <input type="hidden" name="personId" value={personId} />
          <fieldset className="field">
            <legend>Domingos</legend>
            {upcomingSundays(today).map((d) => (
              <label key={d}>
                <input
                  type="checkbox"
                  name="dates"
                  value={d}
                  defaultChecked={offeredByDay.has(d)}
                  disabled={offeredByDay.has(d)}
                />{" "}
                {dateLabel(d)}
                {offeredByDay.has(d) ? " · ya marcado" : ""}
              </label>
            ))}
          </fieldset>
          <label className="field">
            Otra fecha (opcional)
            <input type="date" name="extra" min={today} />
          </label>
          <div>
            <SubmitButton pendingText="Guardando…">
              Marcar los días que puedo
            </SubmitButton>
          </div>
        </form>
        {offered.success && offered.data.length > 0 && (
          <>
            <h3>Días marcados como disponibles</h3>
            <ul className="member-list">
              {offered.data.map((o) => (
                <li key={o.id} className="home-assignment">
                  <strong>{dateLabel(o.day)}</strong>
                  <form action={removeOfferedDay}>
                    <input type="hidden" name="id" value={o.id} />
                    <input type="hidden" name="personId" value={personId} />
                    <SubmitButton
                      variant="outline"
                      pendingText="Quitando…"
                      aria-label={`Quitar ${dateLabel(o.day)}`}
                    >
                      Quitar
                    </SubmitButton>
                  </form>
                </li>
              ))}
            </ul>
          </>
        )}
      </section>
      <section aria-labelledby="add-days-title">
        <h2 id="add-days-title">Marcar días</h2>
        <AvailabilityCalendar
          key={query.t ?? "new"}
          personId={personId}
          today={today}
          mine={mine}
          marked={[...markedDays(days.data)]}
        />
        <details className="avail-range">
          <summary>Bloquear un rango de fechas</summary>
          <p className="muted">
            Para vacaciones largas: hasta 180 días por vez.
          </p>
          <AddDaysForm
            key={query.t ?? "new"}
            personId={personId}
            today={today}
            mine={mine}
          />
        </details>
      </section>
      <section
        className="panel"
        aria-labelledby="days-title"
        style={{ marginTop: 20 }}
      >
        <h2 id="days-title">Días marcados</h2>
        {days.data.length ? (
          <ul className="member-list">
            {days.data.map((row) => {
              const label = rangeLabel(row.starts_on, row.ends_on);
              return (
                <li key={row.id} className="home-assignment">
                  <div>
                    <strong id={`dias-${row.id}`}>{label}</strong>
                    {row.note && <p className="muted">{row.note}</p>}
                  </div>
                  <form action={removeUnavailability}>
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="personId" value={personId} />
                    <SubmitButton
                      variant="outline"
                      pendingText="Quitando…"
                      aria-label={`Quitar ${label}`}
                    >
                      Quitar
                    </SubmitButton>
                  </form>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="muted">No hay días marcados.</p>
        )}
      </section>
    </>
  );
}
