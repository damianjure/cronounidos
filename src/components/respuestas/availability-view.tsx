import { KeepForm } from "@/components/keep-form";
import { ErrorState } from "@/components/error-state";
import { FlashToast } from "@/components/flash-toast";
import { AddDaysForm } from "@/components/availability/add-days-form";
import { BlockedConflicts } from "@/components/availability/blocked-conflicts";
import { ConfirmForm } from "@/components/confirm-form";
import { loadConfirmar } from "@/lib/respuestas";
import { DayAnswers } from "@/components/availability/day-answers";
import { dayBoard } from "@/lib/availability/day-answers";
import { loadToldDays } from "@/lib/availability/told-days";
import { RequiredLabel } from "@/components/ui/required";
import { Users } from "lucide-react";
import { TapList, TapRow } from "@/components/tap-row";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { rangeLabel } from "@/lib/availability/model";
import { firstAskableDay } from "@/lib/availability/dates";
import { linkRequestWhatsappUrl } from "@/lib/share";
import {
  acceptOwnPersonSuggestion,
  createOwnPerson,
  linkOwnPerson,
  removeUnavailability,
} from "@/app/(interno)/disponibilidad/actions";
import { argentinaDate } from "@/lib/schedule-list";
import { permissionRpc } from "@/lib/permission-rpc";
import { readAll } from "@/lib/read-all";
const okMessages: Record<string, string> = {
  agregado: "Días guardados. Coordinación los verá al asignar.",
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
    "Tu cuenta figura en más de una organización. Pedile a Admin que la vincule.",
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
};
type ApprovedAccess = Extract<
  Awaited<ReturnType<typeof requireAccess>>,
  { state: "approved" }
>;

type OwnProfile = {
  data: { person_id: string | null; display_name?: string | null } | null;
  error: unknown;
};

/** The day controls in Mi servicio, also used to manage someone else's days. */
export async function AvailabilityView({
  access,
  query,
  embedded = false,
  own: given,
}: {
  access: ApprovedAccess;
  query: AvailabilityQuery;
  embedded?: boolean;
  /** The viewer's own profile, when the page already read it. */
  own?: OwnProfile;
}) {
  const own: OwnProfile =
    given ??
    (await access.client
      .from("profiles")
      .select("person_id,display_name")
      .eq("user_id", access.user.id)
      .maybeSingle());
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
      ? await readAll(
          () =>
            access.client
              .from("people")
              .select("id,first_name,last_name")
              .eq("org_id", access.orgId)
              .order("first_name"),
          ["id"],
        )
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
              Sumate al directorio con tu nombre. No te agrega a ningún equipo.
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
            <KeepForm action={linkOwnPerson} className="field-grid">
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
            </KeepForm>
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
  // Five independent questions about the same person: one round.
  const [listed, person, offeredRead, told, askable] = await Promise.all([
    access.client.rpc("list_unavailability", { p_person: personId }),
    access.client
      .from("people")
      .select("first_name,last_name")
      .eq("id", personId)
      .maybeSingle(),
    access.client.rpc("list_offered_days", { p_person: personId }),
    // The database only tells each person their own answers.
    mine ? loadToldDays(access.client) : {},
    mine
      ? access.client.rpc("list_askable_teams", { p_org: access.orgId })
      : null,
  ]);
  const days = rows.safeParse(listed.data);
  if (listed.error || !days.success) {
    if (embedded) return <ErrorState title="No se pudo cargar" />;
    throw new Error("No se pudo cargar la disponibilidad.");
  }
  const offered = offeredRows.safeParse(offeredRead.data);
  // The database counts days in UTC: from 21:00 today can no longer be answered.
  const from = firstAskableDay();
  const board =
    !offeredRead.error && offered.success
      ? dayBoard(
          from,
          offered.data.map((o) => o.day),
          days.data,
          told,
        )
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
        query.ok !== "dias" &&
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
      <section
        className="day-answers-section"
        aria-labelledby="day-answers-title"
      >
        <h2 id="day-answers-title">
          {mine ? "¿Qué domingos podés?" : "¿Qué domingos puede?"}
        </h2>
        {/* Without the saved «puedo» the list would lie: it is not shown. */}
        {board ? (
          <DayAnswers
            personId={personId}
            mine={mine}
            embedded={embedded}
            from={from}
            last={board.last}
            days={board.days}
            answers={board.answers}
            told={board.told}
            locked={board.locked}
            trips={board.trips}
            saved={query.ok === "dias" ? query.t : undefined}
          >
            <AddDaysForm
              key={query.ok === "agregado" ? query.t : "new"}
              personId={personId}
              today={today}
              mine={mine}
              embedded={embedded}
            />
          </DayAnswers>
        ) : (
          <ErrorState title="No se pudieron cargar los días" />
        )}
      </section>
      <BlockedConflicts
        meetings={conflicts}
        personId={personId}
        failed={!!assigned?.failed}
        saved={
          query.ok === "agregado" || query.ok === "dias" ? query.t : undefined
        }
      />
      {!!board?.listed.length && (
        <section className="panel" aria-labelledby="days-title">
          <h2 id="days-title">Vacaciones y viajes</h2>
          <ul className="member-list">
            {board.listed.map((row) => {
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
                    }}
                  >
                    <input type="hidden" name="id" value={row.id} />
                    <input type="hidden" name="personId" value={personId} />
                    {embedded && (
                      <input type="hidden" name="volver" value="mi-servicio" />
                    )}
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
        </section>
      )}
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
