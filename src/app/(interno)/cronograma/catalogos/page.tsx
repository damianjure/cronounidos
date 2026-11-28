import { ConfirmForm } from "@/components/confirm-form";
import { notFound } from "next/navigation";
import {
  RequiredLabel,
  RequiredLegend,
  RequiredMark,
} from "@/components/ui/required";
import Link from "next/link";
import { dateLabel } from "@/lib/date-label";
import { z } from "zod";
import { Button } from "@/components/ui/button";
import { SubmitButton } from "@/components/submit-button";
import { BlockTypeForm } from "@/components/editor/block-type-form";
import { fieldDefinition } from "@/lib/editor/model";
import { templateSummaryLabel } from "@/lib/editor/templates";
import { OverflowMenu } from "@/components/overflow-menu";
import {
  editorContext,
  EditorPermissionDeniedError,
} from "@/lib/editor/server";
import {
  applyTemplateSelected,
  deleteBlockTemplate,
  deleteBlockType,
  deleteMeetingType,
  deleteTemplate,
  renameSeries,
  renameTemplate,
  replaceTemplateDefinition,
  saveMeetingBase,
  saveMeetingType,
  setMeetingBaseArchived,
  setSeriesArchived,
} from "./actions";

const messages: Record<string, string> = {
  campos: "Revisá el nombre y los campos del tipo.",
  datos: "Los datos enviados no son válidos.",
  confirmar: "Confirmá la eliminación para continuar.",
  conflicto: "Otro cambio modificó este registro. Recargá e intentá de nuevo.",
  guardar: "No se pudo guardar el cambio.",
  uso: "No se puede eliminar: puede estar en uso por una reunión.",
  reunion: "No se pudo cargar la reunión para la plantilla.",
  permiso: "No tenés permiso para este cambio.",
  serieprivada: "Para cambiar esta serie completa, contactá a Admin.",
  seriedup: "Ya existe otra serie con ese nombre.",
};
// CRONO-13: page sizes of the lists below; the page says when it cut them.
const SERIES_LIMIT = 50;
const MEETINGS_LIMIT = 100;
const WEEKDAYS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];

export const metadata = { title: "Ajustes de reuniones" };

export default async function Catalogos({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    tipo?: string;
    plantilla?: string;
    tipoReunion?: string;
    base?: string;
    serie?: string;
    vista?: string;
  }>;
}) {
  let a: Awaited<ReturnType<typeof editorContext>>;
  try {
    a = await editorContext();
  } catch (error) {
    if (error instanceof EditorPermissionDeniedError) notFound();
    throw error;
  }
  // E19: meeting types, habitual bases, series and block templates. A failed
  // read of these extras hides only that section.
  const [meetingTypes, bases, teamRows, seriesRows, blockTemplates] =
    await Promise.all([
      a.client
        .from("meeting_types")
        .select("id,name")
        .eq("org_id", a.orgId)
        .order("name"),
      a.client
        .from("meeting_bases")
        .select("id,name,team_id,weekdays,start_local_time,archived_at")
        .eq("org_id", a.orgId)
        .order("name"),
      a.client
        .from("teams")
        .select("id,name")
        .eq("org_id", a.orgId)
        .eq("active", true)
        .order("name"),
      a.client
        .from("series")
        .select("id,title,archived_at")
        .eq("org_id", a.orgId)
        .order("title")
        .limit(SERIES_LIMIT + 1),
      a.client
        .from("block_templates")
        .select("id,name")
        .eq("org_id", a.orgId)
        .order("name"),
    ]);
  // CRONO-13: one extra row tells that the list was cut, so it can be said.
  const seriesList = (seriesRows.data ?? []).slice(0, SERIES_LIMIT);
  const seriesCut = (seriesRows.data?.length ?? 0) > SERIES_LIMIT;
  const seriesInfo = new Map<string, { count: number; canRename: boolean }>();
  await Promise.all(
    seriesList.map(async (row) => {
      const r = await a.client.rpc("series_summary", { p_series: row.id });
      const v = r.data as { count: number; canRename: boolean } | null;
      if (!r.error && v) seriesInfo.set(row.id, v);
    }),
  );
  const teamName = new Map((teamRows.data ?? []).map((t) => [t.id, t.name]));
  const [types, templates, meetings, params] = await Promise.all([
    a.client
      .from("block_types")
      .select("id,name,version,field_schema_json")
      .eq("org_id", a.orgId)
      .order("name"),
    a.client
      .from("meeting_templates")
      .select("id,name,definition_version,definition_json")
      .eq("org_id", a.orgId)
      .order("name"),
    a.client
      .from("meetings")
      .select(
        "id,title,date,version,status,published_revision_id,draft_revision_id",
      )
      .eq("org_id", a.orgId)
      .is("parent_meeting_id", null)
      .order("date", { ascending: false })
      .limit(MEETINGS_LIMIT + 1),
    searchParams,
  ]);
  if (types.error || templates.error || meetings.error)
    throw new Error("No se pudieron consultar los tipos y plantillas.");
  const meetingList = (meetings.data ?? []).slice(0, MEETINGS_LIMIT);
  const meetingsCut = (meetings.data?.length ?? 0) > MEETINGS_LIMIT;
  // Saving or deleting an activity type comes back to its own tab.
  const view =
    params.vista === "tipos" || params.tipo || params.error === "campos"
      ? "tipos"
      : "reuniones";
  return (
    <>
      <div className="page-heading page-heading-row">
        <div>
          <h1>Ajustes de reuniones</h1>
        </div>
        <Button asChild variant="outline">
          <Link href="/cronograma">Volver al cronograma</Link>
        </Button>
      </div>
      <nav className="admin-tabs" aria-label="Ajustes de reuniones">
        <Link
          href="/cronograma/catalogos"
          aria-current={view === "reuniones" ? "page" : undefined}
        >
          Reuniones
        </Link>
        <Link
          href="/cronograma/catalogos?vista=tipos"
          aria-current={view === "tipos" ? "page" : undefined}
        >
          Tipos de actividad
        </Link>
      </nav>
      {params.error && (
        <p className="notice error" role="alert">
          {messages[params.error] ?? "No se pudo completar la operación."}
        </p>
      )}
      {meetingsCut && (
        <p className="notice" role="status">
          Las listas de reuniones muestran solo las {MEETINGS_LIMIT} más
          recientes; las anteriores no aparecen para elegir acá.
        </p>
      )}
      {(params.tipo ||
        params.plantilla ||
        params.tipoReunion ||
        params.base ||
        params.serie) && (
        <p className="notice" role="status">
          Cambio guardado.
        </p>
      )}
      {view === "tipos" && (
        <>
          <section className="panel">
            <h2>Tipos de actividad</h2>
            <details>
              <summary>Crear tipo de actividad</summary>
              <BlockTypeForm />
            </details>
            <ul className="member-list">
              {types.data?.map((row) => {
                const fields = z
                  .array(fieldDefinition)
                  .parse(row.field_schema_json);
                return (
                  <li key={row.id} className="catalog-item">
                    <details name="catalog-item" className="catalog-details">
                      <summary className="catalog-two-line">
                        <span>
                          <strong>{row.name}</strong>
                          <small className="muted">
                            {fields.length}{" "}
                            {fields.length === 1 ? "campo" : "campos"}
                          </small>
                        </span>
                      </summary>
                      <p className="muted">
                        Versión {row.version}. Editar el tipo sube la versión
                        sin reescribir las actividades anteriores.
                      </p>
                      <BlockTypeForm
                        initial={{
                          id: row.id,
                          name: row.name,
                          version: row.version,
                          fields,
                        }}
                      />
                    </details>
                    <OverflowMenu label={`Más acciones de ${row.name}`}>
                      <ConfirmForm
                        action={deleteBlockType}
                        confirm={{
                          title: "¿Eliminar este tipo de actividad?",
                          description:
                            "No se puede deshacer. Las actividades que ya lo usan no cambian.",
                          confirmLabel: "Eliminar tipo",
                        }}
                      >
                        <input type="hidden" name="id" value={row.id} />
                        <SubmitButton variant="danger">
                          Eliminar tipo
                        </SubmitButton>
                      </ConfirmForm>
                    </OverflowMenu>
                  </li>
                );
              })}
            </ul>
          </section>
        </>
      )}
      {view === "reuniones" && (
        <>
          <section className="panel" style={{ marginTop: 24 }}>
            <h2>Plantillas de reunión</h2>
            <ul className="member-list">
              {templates.data?.map((row) => (
                <li key={row.id} className="catalog-item">
                  <details name="catalog-item" className="catalog-details">
                    <summary className="catalog-two-line">
                      <span>
                        <strong>{row.name}</strong>
                        <small className="muted">
                          {templateSummaryLabel(row.definition_json)}
                        </small>
                      </span>
                    </summary>
                    <p className="muted">
                      Versión {row.definition_version}. Las copias nuevas
                      reinician las confirmaciones.
                    </p>
                    <form action={renameTemplate} className="field-grid">
                      <RequiredLegend />
                      <input type="hidden" name="id" value={row.id} />
                      <input
                        type="hidden"
                        name="version"
                        value={row.definition_version}
                      />
                      <label className="field">
                        <RequiredLabel>Nombre</RequiredLabel>{" "}
                        <input
                          name="name"
                          defaultValue={row.name}
                          minLength={2}
                          maxLength={120}
                          required
                        />
                      </label>
                      <SubmitButton variant="outline">
                        Renombrar plantilla
                      </SubmitButton>
                    </form>
                    <form
                      action={replaceTemplateDefinition}
                      className="field-grid"
                    >
                      <RequiredLegend />
                      <input type="hidden" name="id" value={row.id} />
                      <input
                        type="hidden"
                        name="version"
                        value={row.definition_version}
                      />
                      <label className="field">
                        <RequiredLabel>
                          Reemplazar definición desde una reunión guardada
                        </RequiredLabel>
                        <select name="meetingId" required defaultValue="">
                          <option value="" disabled>
                            Elegí una reunión
                          </option>
                          {meetingList.map((meeting) => (
                            <option key={meeting.id} value={meeting.id}>
                              {dateLabel(meeting.date)} · {meeting.title}
                            </option>
                          ))}
                        </select>
                      </label>
                      <SubmitButton
                        variant="outline"
                        className="catalog-template-action"
                      >
                        Actualizar plantilla para futuras reuniones
                      </SubmitButton>
                    </form>
                    <details>
                      <summary>
                        Aplicar v{row.definition_version} a reuniones existentes
                      </summary>
                      <form
                        action={applyTemplateSelected}
                        className="field-grid"
                      >
                        <input type="hidden" name="id" value={row.id} />
                        <input
                          type="hidden"
                          name="version"
                          value={row.definition_version}
                        />
                        <p className="muted">
                          Elegí hasta 20 reuniones. La operación es atómica: si
                          alguna cambió, no se modifica ninguna. Una reunión
                          publicada conserva la versión pública y recibe un
                          borrador nuevo. No se reemplazan borradores ya
                          abiertos de reuniones publicadas.
                        </p>
                        <p className="muted">
                          Se reemplaza la estructura y el contenido de los
                          bloques. Los responsables y sus confirmaciones se
                          conservan solo en bloques con igual nombre y tipo; los
                          bloques nuevos quedan sin responsables. Las
                          asignaciones anteriores quedan en el historial. Revisá
                          el borrador antes de publicarlo.
                        </p>
                        <div
                          role="group"
                          aria-label="Reuniones para actualizar"
                        >
                          {meetingList
                            .filter(
                              (meeting) =>
                                meeting.status !== "finished" &&
                                meeting.status !== "cancelled" &&
                                !(
                                  meeting.published_revision_id &&
                                  meeting.draft_revision_id
                                ),
                            )
                            .map((meeting) => (
                              <label className="field" key={meeting.id}>
                                <span>
                                  <input
                                    type="checkbox"
                                    name="targets"
                                    value={`${meeting.id}:${meeting.version}`}
                                  />{" "}
                                  {dateLabel(meeting.date)} · {meeting.title}{" "}
                                  {meeting.published_revision_id
                                    ? "(publicada; crea borrador)"
                                    : "(borrador)"}
                                </span>
                              </label>
                            ))}
                        </div>
                        <label className="field">
                          <span>
                            <input
                              type="checkbox"
                              name="confirm"
                              value="yes"
                              required
                            />{" "}
                            Confirmo que seleccioné estas reuniones y revisaré
                            los borradores antes de publicarlos.
                            <RequiredMark />
                          </span>
                        </label>
                        <SubmitButton variant="outline">
                          Crear borradores desde esta plantilla
                        </SubmitButton>
                      </form>
                    </details>
                  </details>
                  <OverflowMenu label={`Más acciones de ${row.name}`}>
                    <ConfirmForm
                      action={deleteTemplate}
                      confirm={{
                        title: "¿Eliminar esta plantilla?",
                        description:
                          "No se puede deshacer. Las reuniones ya creadas con ella no cambian.",
                        confirmLabel: "Eliminar plantilla",
                      }}
                    >
                      <input type="hidden" name="id" value={row.id} />
                      <SubmitButton variant="danger">
                        Eliminar plantilla
                      </SubmitButton>
                    </ConfirmForm>
                  </OverflowMenu>
                </li>
              ))}
            </ul>
            \1
            <p className="hint muted">
              Los cambios valen para reuniones nuevas. Para crear una plantilla,
              guardá una reunión y elegí “Guardar como plantilla” desde el
              editor.
            </p>
          </section>
          <section className="panel" style={{ marginTop: 24 }}>
            <h2>Tipos de reunión</h2>
            <p className="muted">
              Los tipos aparecen en «Tipo» al crear una reunión.
            </p>
            <form action={saveMeetingType} className="field-grid">
              <label className="field">
                <RequiredLabel>Nombre del tipo</RequiredLabel>
                <input name="name" minLength={2} maxLength={80} required />
              </label>
              <SubmitButton variant="outline">
                Crear tipo de reunión
              </SubmitButton>
            </form>
            <ul className="member-list">
              {meetingTypes.data?.map((row) => (
                <li key={row.id} className="catalog-item">
                  <form action={saveMeetingType} className="field-grid">
                    <input type="hidden" name="id" value={row.id} />
                    <input
                      name="name"
                      aria-label={`Nombre de ${row.name}`}
                      defaultValue={row.name}
                      minLength={2}
                      maxLength={80}
                    />
                    <SubmitButton variant="outline">Guardar</SubmitButton>
                  </form>
                  <OverflowMenu label={`Más acciones de ${row.name}`}>
                    <ConfirmForm
                      action={deleteMeetingType}
                      confirm={{
                        title: "¿Eliminar este tipo de reunión?",
                        description: "No se puede deshacer.",
                        confirmLabel: "Eliminar tipo",
                      }}
                    >
                      <input type="hidden" name="id" value={row.id} />
                      <SubmitButton variant="danger">
                        Eliminar tipo
                      </SubmitButton>
                    </ConfirmForm>
                  </OverflowMenu>
                </li>
              ))}
            </ul>
            {!meetingTypes.data?.length && (
              <p className="muted">Todavía no hay tipos de reunión.</p>
            )}
          </section>
          {!bases.error && (
            <section className="panel" style={{ marginTop: 24 }}>
              <h2>Reuniones habituales</h2>
              <p className="muted">
                Una base guarda nombre, días y horario. Editarla no cambia las
                consultas ya enviadas. Consultar disponibilidad desde una base
                no crea reuniones.
              </p>
              <details>
                <summary>Crear reunión habitual</summary>
                <form action={saveMeetingBase} className="field-grid">
                  <RequiredLegend />
                  <label className="field">
                    <RequiredLabel>Nombre</RequiredLabel>
                    <input name="name" maxLength={120} required />
                  </label>
                  <fieldset className="field">
                    <legend>Días</legend>
                    {WEEKDAYS.map((d, i) => (
                      <label key={d}>
                        <input type="checkbox" name="weekday" value={i} /> {d}
                      </label>
                    ))}
                  </fieldset>
                  <label className="field">
                    <RequiredLabel>Hora de inicio</RequiredLabel>
                    <input
                      type="time"
                      name="start"
                      defaultValue="10:00"
                      required
                    />
                  </label>
                  <label className="field">
                    Alcance
                    <select name="teamId" defaultValue="">
                      <option value="">General (todo el programa)</option>
                      {teamRows.data?.map((t) => (
                        <option key={t.id} value={t.id}>
                          Solo {t.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <SubmitButton variant="outline">Crear</SubmitButton>
                </form>
              </details>
              <ul className="member-list">
                {bases.data?.map((b) => (
                  <li key={b.id} className="catalog-item">
                    <span>
                      {b.name} ·{" "}
                      {(b.weekdays as number[])
                        .map((d) => WEEKDAYS[d])
                        .join(", ")}{" "}
                      · {String(b.start_local_time).slice(0, 5)} ·{" "}
                      {b.team_id
                        ? `Solo ${teamName.get(b.team_id) ?? "equipo"}`
                        : "General"}
                      {b.archived_at ? " · Archivada" : ""}
                    </span>
                    <form action={setMeetingBaseArchived}>
                      <input type="hidden" name="id" value={b.id} />
                      <input
                        type="hidden"
                        name="archived"
                        value={b.archived_at ? "no" : "yes"}
                      />
                      <SubmitButton variant="outline">
                        {b.archived_at ? "Reactivar" : "Archivar"}
                      </SubmitButton>
                    </form>
                  </li>
                ))}
              </ul>
              {!bases.data?.length && (
                <p className="muted">Todavía no hay reuniones habituales.</p>
              )}
            </section>
          )}
          {!seriesRows.error && (
            <section className="panel" style={{ marginTop: 24 }}>
              <h2>Series</h2>
              <p className="muted">
                Renombrar cambia el nombre en todas las reuniones de la serie,
                las terminadas incluidas. Solo quien ve todas sus reuniones
                puede hacerlo.
              </p>
              <ul className="member-list">
                {seriesList.map((row) => {
                  const info = seriesInfo.get(row.id);
                  return (
                    <li key={row.id} className="catalog-item">
                      <form action={renameSeries} className="field-grid">
                        <input type="hidden" name="id" value={row.id} />
                        <input
                          type="hidden"
                          name="count"
                          value={info?.count ?? 0}
                        />
                        <label className="field">
                          Nombre de la serie
                          <input
                            name="name"
                            aria-label={`Nombre de la serie ${row.title}`}
                            defaultValue={row.title}
                            maxLength={120}
                            disabled={!info?.canRename}
                          />
                        </label>
                        <SubmitButton
                          variant="outline"
                          disabled={!info?.canRename}
                        >
                          Renombrar {info?.count ?? 0} reuniones
                        </SubmitButton>
                        {!info?.canRename && (
                          <small>
                            Para cambiar esta serie completa, contactá a Admin.
                          </small>
                        )}
                      </form>
                      <form action={setSeriesArchived}>
                        <input type="hidden" name="id" value={row.id} />
                        <input
                          type="hidden"
                          name="archived"
                          value={row.archived_at ? "no" : "yes"}
                        />
                        <SubmitButton variant="outline">
                          {row.archived_at ? "Reactivar" : "Archivar"}
                        </SubmitButton>
                      </form>
                    </li>
                  );
                })}
              </ul>
              {!seriesList.length && (
                <p className="muted">Todavía no hay series.</p>
              )}
              {seriesCut && (
                <p className="muted" role="status">
                  Se muestran las primeras {SERIES_LIMIT} series por orden
                  alfabético; las demás no aparecen acá.
                </p>
              )}
            </section>
          )}
        </>
      )}
      {view === "tipos" && !blockTemplates.error && (
        <section className="panel" style={{ marginTop: 24 }}>
          <h2>Plantillas de bloque</h2>
          <p className="muted">
            Para crear una, abrí una actividad en el editor y elegí «Guardar
            como plantilla de bloque». Cambiar una parte en una reunión no
            cambia la plantilla.
          </p>
          <ul className="member-list">
            {blockTemplates.data?.map((row) => (
              <li key={row.id} className="catalog-item">
                <span>{row.name}</span>
                <ConfirmForm
                  action={deleteBlockTemplate}
                  confirm={{
                    title: "¿Eliminar esta plantilla de bloque?",
                    description: "No se puede deshacer.",
                    confirmLabel: "Eliminar",
                  }}
                >
                  <input type="hidden" name="id" value={row.id} />
                  <SubmitButton variant="danger">Eliminar</SubmitButton>
                </ConfirmForm>
              </li>
            ))}
          </ul>
          {!blockTemplates.data?.length && (
            <p className="muted">Todavía no hay plantillas de bloque.</p>
          )}
        </section>
      )}
    </>
  );
}
