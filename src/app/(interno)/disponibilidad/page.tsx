import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { Field } from "@/components/ui/field";
import { rangeLabel } from "@/lib/availability/model";
import { addUnavailability, removeUnavailability } from "./actions";
const okMessages: Record<string, string> = {
  agregado: "Días guardados. Planificación los verá al asignar.",
  quitado: "Días quitados.",
};
const errorMessages: Record<string, string> = {
  rango:
    "Revisá las fechas: la final no puede ser anterior a la inicial, hasta 180 días por vez y no en el pasado.",
  permiso: "No tenés permiso para cargar la disponibilidad de esta persona.",
  guardar: "No se pudo guardar. Intentá de nuevo.",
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
export const metadata = { title: "Mi disponibilidad" };

export default async function Availability({
  searchParams,
}: {
  searchParams: Promise<{ persona?: string; ok?: string; error?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  const own = await access.client
    .from("profiles")
    .select("person_id")
    .eq("user_id", access.user.id)
    .maybeSingle();
  const requested = z.uuid().safeParse(query.persona);
  const personId = requested.success
    ? requested.data
    : (own.data?.person_id as string | null | undefined);
  const mine = !!personId && personId === own.data?.person_id;
  if (!personId)
    return (
      <>
        <h1>Disponibilidad</h1>
        <p className="notice">
          Tu cuenta todavía no está vinculada a una persona del directorio.
          Pedile a administración que la vincule para cargar tus días.
        </p>
      </>
    );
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
  const name = person.data
    ? `${person.data.first_name} ${person.data.last_name}`
    : null;
  const today = new Date().toISOString().slice(0, 10);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>
            {mine
              ? "Mi disponibilidad"
              : `Disponibilidad${name ? ` de ${name}` : ""}`}
          </h1>
          <p className="muted">
            {mine
              ? "Marcá los días en que no podés servir. Quien planifica lo verá antes de asignarte."
              : "Días en que esta persona no puede servir. Quien planifica lo verá antes de asignarla."}
          </p>
        </div>
      </div>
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
      <section className="panel" aria-labelledby="add-days-title">
        <h2 id="add-days-title">Agregar días</h2>
        <form action={addUnavailability} className="field-grid">
          <RequiredLegend />
          <input type="hidden" name="personId" value={personId} />
          <label className="field">
            <RequiredLabel>Desde</RequiredLabel>
            <input type="date" name="startsOn" min={today} required />
          </label>
          <label className="field">
            Hasta (opcional)
            <input type="date" name="endsOn" min={today} />
          </label>
          <Field
            id="nota"
            label="Nota (opcional)"
            hint={`Solo la ven ${mine ? "vos" : "esta persona"} y administración.`}
          >
            {(attrs) => <input name="note" maxLength={300} {...attrs} />}
          </Field>
          <div>
            <SubmitButton>Guardar días</SubmitButton>
          </div>
        </form>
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
