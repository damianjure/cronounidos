import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { SubmitButton } from "@/components/submit-button";
import { EditorTabs } from "@/components/editor/editor-tabs";
import { OverflowMenu } from "@/components/overflow-menu";
import {
  STATUS_LABEL,
  groupRows,
  participantCoverage,
  participantRows,
} from "@/lib/program/participants";
import {
  addParticipant,
  confirmParticipant,
  createGroup,
  removeParticipant,
} from "./actions";

const errors: Record<string, string> = {
  permiso: "No tenés permiso para esa acción.",
  repetido: "Esa persona o grupo ya está en el bloque.",
  datos: "Faltan datos o no son válidos.",
  guardar: "No se pudo guardar. Intentá de nuevo.",
  conflicto:
    "La participación cambió. Revisá la respuesta actual antes de volver a guardar.",
  cerrada:
    "La reunión ya está cerrada o cancelada. No se modificó la participación.",
  disponibilidad:
    "La persona marcó que no está disponible. Elegí otra persona o registrá un motivo acordado de excepción.",
};

export const metadata = { title: "Participantes" };

export default async function Participants({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string; ok?: string }>;
}) {
  const { id } = await params;
  if (!/^[0-9a-f-]{36}$/i.test(id)) notFound();
  const query = await searchParams;
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  // Keep the page behind the existing production guard. Personal confirmation
  // RPCs keep their narrower read rules; this does not change database grants.
  const groupsResult = await access.client.rpc("list_meeting_groups", {
    p_org: access.orgId,
  });
  if (groupsResult.error) {
    if (
      groupsResult.error.code === "42501" ||
      groupsResult.error.message.includes("Forbidden")
    )
      notFound();
    throw new Error("No se pudieron verificar los permisos de participantes.");
  }
  const listed = await access.client.rpc("list_meeting_participants", {
    p_meeting: id,
  });
  if (listed.error) {
    if (listed.error.message.includes("Forbidden")) notFound();
    throw new Error("No se pudieron consultar los participantes.");
  }
  const rows = participantRows.parse(listed.data);
  const meeting = await access.client
    .from("meetings")
    .select("title,draft_revision_id,published_revision_id")
    .eq("id", id)
    .maybeSingle();
  const revisionId =
    meeting.data?.published_revision_id ?? meeting.data?.draft_revision_id;
  const blocks = revisionId
    ? ((
        await access.client
          .from("meeting_blocks")
          .select("client_key,name,sort_order")
          .eq("revision_id", revisionId)
          .order("sort_order")
      ).data ?? [])
    : [];
  // The page guard above has already established production access.
  const production = true;
  const groups = groupRows.parse(groupsResult.data);
  const people = production
    ? ((
        await access.client
          .from("people")
          .select("id,first_name,last_name")
          .eq("org_id", access.orgId)
          .eq("active", true)
          .order("first_name")
      ).data ?? [])
    : [];
  const summary = participantCoverage(rows);
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Participantes</h1>
          <p className="muted">{meeting.data?.title ?? "Reunión"}</p>
        </div>
      </div>
      {production ? (
        <EditorTabs id={id} current="participantes" />
      ) : (
        <p>
          <Link href={`/cronograma/${id}`}>Volver al cronograma</Link>
        </p>
      )}
      {query.error && (
        <p role="alert" className="error">
          {errors[query.error] ?? errors.guardar}
        </p>
      )}
      {query.ok && (
        <p role="status">
          Cambios guardados.{" "}
          {production && (
            <Link href={`/cronograma/${id}/puestos`}>
              Revisar cruces y justificar excepciones
            </Link>
          )}
        </p>
      )}
      <details className="page-help">
        <summary>
          Cómo cuentan en la cobertura · {summary.confirmed}/{summary.total}{" "}
          confirmados
        </summary>
        <p>
          Cada participante o grupo cuenta como un puesto requerido en la
          cobertura: {summary.confirmed}/{summary.total} confirmados. Los
          invitados de una vez no están acá: siguen en el editor.
        </p>
      </details>
      {production && (
        <section className="panel">
          <h2>Agregar al bloque</h2>
          <form action={addParticipant} className="auth-form">
            <input type="hidden" name="meetingId" value={id} />
            <label className="field">
              Bloque
              <select name="blockKey" required>
                {blocks.map((b) => (
                  <option key={b.client_key} value={b.client_key}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Persona
              <select name="personId" defaultValue="">
                <option value="">— o elegí un grupo —</option>
                {people.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.first_name} {p.last_name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Grupo
              <select name="groupId" defaultValue="">
                <option value="">—</option>
                {groups.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="field">
              Función (bienvenida, oración, cierre…)
              <input name="function" maxLength={80} />
            </label>
            <label className="field">
              Motivo de excepción de disponibilidad (opcional, solo para una
              persona)
              <input name="unavailableReason" minLength={3} maxLength={300} />
            </label>
            <SubmitButton>Agregar participante o grupo</SubmitButton>
          </form>
          <details>
            <summary>Crear un grupo (coro, quinteto…)</summary>
            <form action={createGroup} className="auth-form">
              <input type="hidden" name="meetingId" value={id} />
              <label className="field">
                Nombre
                <input name="name" maxLength={80} required />
              </label>
              <label className="field">
                Referente (opcional)
                <select name="referentId" defaultValue="">
                  <option value="">Sin referente</option>
                  {people.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.first_name} {p.last_name}
                    </option>
                  ))}
                </select>
              </label>
              <SubmitButton>Crear grupo</SubmitButton>
            </form>
          </details>
        </section>
      )}
      <section className="panel" style={{ marginTop: 24 }}>
        <h2>En esta reunión</h2>
        {!rows.length && <p className="muted">Todavía no hay participantes.</p>}
        <ul className="position-list">
          {rows.map((r) => {
            const name =
              r.kind === "group" ? r.label : (r.personName ?? "Persona");
            return (
              <li key={r.id}>
                <article className="position-card" aria-label={name}>
                  <div className="position-head">
                    <h3>{name}</h3>
                    <span className="pill" data-state={r.status}>
                      {STATUS_LABEL[r.status]}
                    </span>
                  </div>
                  <p className="muted">
                    {blocks.find((b) => b.client_key === r.blockKey)?.name ??
                      "Bloque"}
                    {r.kind === "person" && r.function
                      ? ` · ${r.function}`
                      : ""}
                    {r.referentName ? ` · Referente: ${r.referentName}` : ""}
                    {r.confirmedBy ? ` · Respondió ${r.confirmedBy}` : ""}
                  </p>
                  {r.note && <p className="muted">Nota: {r.note}</p>}
                  {r.history.length > 0 && (
                    <details>
                      <summary>Historial de respuestas</summary>
                      <ul>
                        {r.history.map((h, i) => (
                          <li key={i}>
                            {h.event === "baseline"
                              ? "Estado al activar el historial"
                              : h.event === "created"
                                ? "Participación agregada"
                                : "Respuesta guardada"}
                            {h.status ? ` · ${STATUS_LABEL[h.status]}` : ""}
                            {h.note ? ` · ${h.note}` : ""}
                            {" · "}
                            <time dateTime={h.at}>
                              {new Date(h.at).toLocaleString("es-AR", {
                                timeZone: "America/Argentina/Buenos_Aires",
                              })}
                            </time>
                          </li>
                        ))}
                      </ul>
                    </details>
                  )}
                  {production &&
                    r.kind === "person" &&
                    r.hasAccount === false && (
                      <p className="muted">Sin cuenta: confirma Producción.</p>
                    )}
                  {r.canConfirm && (
                    <form
                      action={confirmParticipant}
                      className="editor-toolbar"
                    >
                      <input type="hidden" name="meetingId" value={id} />
                      <input type="hidden" name="participantId" value={r.id} />
                      <input
                        type="hidden"
                        name="expectedVersion"
                        value={r.version}
                      />
                      <label className="field">
                        Nota (opcional)
                        <input
                          name="note"
                          maxLength={200}
                          defaultValue={r.note ?? ""}
                        />
                      </label>
                      <button
                        className="button"
                        name="status"
                        value="confirmed"
                      >
                        Confirmar
                      </button>
                      <button
                        className="button button-outline"
                        name="status"
                        value="unavailable"
                      >
                        No puede
                      </button>
                    </form>
                  )}
                  {r.canRemove && (
                    <OverflowMenu label={`Más opciones de ${name}`}>
                      <form action={removeParticipant}>
                        <input type="hidden" name="meetingId" value={id} />
                        <input
                          type="hidden"
                          name="participantId"
                          value={r.id}
                        />
                        <input
                          type="hidden"
                          name="expectedVersion"
                          value={r.version}
                        />
                        <button className="button button-outline">
                          Quitar
                        </button>
                      </form>
                    </OverflowMenu>
                  )}
                </article>
              </li>
            );
          })}
        </ul>
      </section>
    </>
  );
}
