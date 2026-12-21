import { ErrorState } from "@/components/error-state";
import { FlashToast } from "@/components/flash-toast";
import { AddDaysForm } from "@/components/availability/add-days-form";
import { BlockedConflicts } from "@/components/availability/blocked-conflicts";
import { ConfirmForm } from "@/components/confirm-form";
import { loadConfirmar } from "@/lib/respuestas";
import { AvailabilityCalendar } from "@/components/availability/availability-calendar";
import { markedDays } from "@/lib/availability/calendar";
import { RequiredLabel } from "@/components/ui/required";
import { Users } from "lucide-react";
import { DayPicker } from "@/components/availability/day-picker";
import { TapList, TapRow } from "@/components/tap-row";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { rangeLabel } from "@/lib/availability/model";
import { sundaysByWholeMonth } from "@/lib/availability/dates";
import { linkRequestWhatsappUrl } from "@/lib/share";
import {
  acceptOwnPersonSuggestion,
  createOwnPerson,
  linkOwnPerson,
  removeUnavailability,
  offerDays,
  removeOfferedDay,
} from "@/app/(interno)/disponibilidad/actions";
import { dateLabel } from "@/lib/date-label";
import { argentinaDate } from "@/lib/schedule-list";
import { permissionRpc } from "@/lib/permission-rpc";
const okMessages: Record<string, string> = {
  agregado: "Días guardados. Coordinación los verá al asignar.",
  ofrecidos: "Listo. Coordinación verá que podés esos días.",
  quitado: "Días quitados.",
  vinculado: "Cuenta vinculada a tu persona.",
  respuesta: "Respuesta guardada.",
};
const errorMessages: Record<string, string> = {
  rango:
    "Revisá las fechas: hasta 180 días, sin pasado y la final después de la inicial.",
  permiso: "No tenés permiso para cargar la disponibilidad de esta persona.",
  guardar:
    "No se guardó. Tus datos siguen acá. Revisá la conexión y reintentá.",
  datos: "Elegí una persona de la lista.",
  vincular: "No se pudo vincular la cuenta. Reintentá.",
  crear: "No se pudo crear tu persona. Reintentá.",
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
  /** `no` opens «No puedo»; anything else opens «Puedo». */
  dias?: string;
};
type ApprovedAccess = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;

/** The day controls in Mi servicio, also used to manage someone else's days. */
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
  if (embedded && own.error) return <ErrorState title="No se pudo cargar" />;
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
    const admin = await permissionRpc(access.client, "has_permission", {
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
            No se pudo consultar el vínculo sugerido. Reintentá.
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
            <p>Si no encontrás tu nombre o necesitás ayuda, hablá con Admin.</p>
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
  if (listed.error || !days.success) {
    if (embedded) return <ErrorState title="No se pudo cargar" />;
    throw new Error("No se pudo cargar la disponibilidad.");
  }
  const offeredRead = await access.client.rpc("list_offered_days", {
    p_person: personId,
  });
  const offered = offeredRows.safeParse(offeredRead.data);
  const offeredFailed = !!offeredRead.error || !offered.success;
  const blocked = markedDays(days.data);
  // One answer per day on screen: «no puedo» wins over an earlier offer.
  const taken: Record<string, "yes" | "no"> = {};
  for (const o of offered.success ? offered.data : []) taken[o.day] = "yes";
  for (const day of blocked) taken[day] = "no";
  const askable = mine
    ? await access.client.rpc("list_askable_teams", { p_org: access.orgId })
    : null;
  const canAsk = Array.isArray(askable?.data) && askable.data.length > 0;
  const name = person.data
    ? `${person.data.first_name} ${person.data.last_name}`
    : null;
  const today = argentinaDate();
  // Only the person can decline their own turn, so only their view asks.
  const assigned =
    mine && days.data.length
      ? await loadConfirmar(access.client, access.orgId, access.user.id)
      : null;
  const conflicts = (assigned?.meetings ?? []).filter(
    (meeting) =>
      meeting.own.length > 0 &&
      days.data.some(
        (d) => d.starts_on <= meeting.date && meeting.date <= d.ends_on,
      ),
  );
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
                ? "Marcá los días en que podés servir. Coordinación los ve antes de asignarte."
                : "Días en que esta persona puede servir y días en que no. Coordinación los ve antes de asignarla."}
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
        query.ok !== "ofrecidos" &&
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
      {/* Plain radios and CSS: both answers stay mounted, so switching never
          loses the days already picked, and it works before the script runs. */}
      <div className="day-modes">
        <fieldset className="segmented">
          <legend className="sr-only">Qué días marcar</legend>
          <label>
            <input
              type="radio"
              name="dias"
              value="si"
              defaultChecked={query.dias !== "no"}
            />
            {mine ? "Puedo" : "Puede"}
          </label>
          <label>
            <input
              type="radio"
              name="dias"
              value="no"
              defaultChecked={query.dias === "no"}
            />
            {mine ? "No puedo" : "No puede"}
          </label>
        </fieldset>
        <div className="day-mode" data-mode="si">
          {query.ok === "ofrecidos" && (
            <p className="notice" role="status">
              {okMessages.ofrecidos}
            </p>
          )}
          <section aria-labelledby="offer-days-title">
            <h2 id="offer-days-title">
              {mine ? "Domingos que puedo" : "Domingos que puede"}
            </h2>
            {offeredFailed && (
              <p className="notice error" role="alert">
                No se pudieron cargar tus días. Reintentá.
              </p>
            )}
            <form action={offerDays} className="panel day-offer">
              <input type="hidden" name="personId" value={personId} />
              <DayPicker
                key={JSON.stringify(taken)}
                days={sundaysByWholeMonth(today)}
                today={today}
                label="Marcar días"
                verb="Marcar"
                pendingText="Guardando…"
                taken={taken}
                foldExtra
              />
            </form>
          </section>
          {offered.success && offered.data.length > 0 && (
            <section className="panel" aria-labelledby="offered-title">
              <h2 id="offered-title">
                {mine ? "Avisaste que podés" : "Avisó que puede"}
              </h2>
              <ul className="member-list">
                {offered.data.map((o) => (
                  <li key={o.id} className="home-assignment">
                    <div>
                      <strong>{dateLabel(o.day)}</strong>
                      {blocked.has(o.day) && (
                        <p className="muted">
                          {mine
                            ? "Después marcaste que no podés."
                            : "Después se marcó que no puede."}
                        </p>
                      )}
                    </div>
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
            </section>
          )}
        </div>
        <div className="day-mode" data-mode="no">
          <section aria-labelledby="add-days-title">
            <h2 id="add-days-title">
              {mine ? "Días que no puedo" : "Días que no puede"}
            </h2>
            <AvailabilityCalendar
              key={query.t ?? "new"}
              personId={personId}
              today={today}
              mine={mine}
              marked={[...blocked]}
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
          <BlockedConflicts
            meetings={conflicts}
            personId={personId}
            failed={!!assigned?.failed}
            saved={query.ok === "agregado" ? query.t : undefined}
          />
          <section className="panel" aria-labelledby="days-title">
            <h2 id="days-title">
              {mine ? "Avisaste que no podés" : "Avisó que no puede"}
            </h2>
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
                      <ConfirmForm
                        action={removeUnavailability}
                        confirm={{
                          title: `¿Quitar ${label}?`,
                          description: mine
                            ? "Quien arma la reunión ya no va a ver que no podés."
                            : "Quien arma la reunión ya no va a ver que no puede.",
                          confirmLabel: "Quitar",
                          destructive: true,
                        }}
                      >
                        <input type="hidden" name="id" value={row.id} />
                        <input type="hidden" name="personId" value={personId} />
                        <SubmitButton
                          variant="outline"
                          pendingText="Quitando…"
                          aria-label={`Quitar ${label}`}
                        >
                          Quitar
                        </SubmitButton>
                      </ConfirmForm>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="muted">No hay días marcados.</p>
            )}
          </section>
        </div>
      </div>
      {canAsk && (
        <TapList>
          <TapRow
            href="/mi-area/equipo?tab=disponibilidad"
            title="Disponibilidad de mi equipo"
            detail="Preguntar quién puede"
            lead={
              <span className="tap-row-icon">
                <Users size={20} aria-hidden="true" />
              </span>
            }
          />
        </TapList>
      )}
    </>
  );
}
