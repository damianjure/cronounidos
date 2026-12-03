import { ConfirmForm } from "@/components/confirm-form";
import { notFound } from "next/navigation";
import {
  RequiredLabel,
  RequiredLegend,
  RequiredMark,
} from "@/components/ui/required";
import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import {
  PersonSheetRows,
  type SheetRow,
} from "@/components/directory/person-sheet-rows";
import { loadNavContext } from "@/lib/nav-context";
import { dateLabel } from "@/lib/date-label";
import { z } from "zod";
import { SubmitButton } from "@/components/submit-button";
import { BlockTypeForm } from "@/components/editor/block-type-form";
import { fieldDefinition } from "@/lib/editor/model";
import { templateSummaryLabel } from "@/lib/editor/templates";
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
  renameTemplate,
  replaceTemplateDefinition,
  saveMeetingBase,
  saveMeetingType,
  setMeetingBaseArchived,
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
  nombre: "Ya hay un tipo con ese nombre. Elegí otro.",
};
// CRONO-13: page size of the meeting list below; the page says when it cut it.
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
  // E19: meeting types, habitual bases and block templates. A failed read of
  // these extras hides only that section.
  const [meetingTypes, bases, teamRows, blockTemplates, nav] =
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
        .from("block_templates")
        .select("id,name")
        .eq("org_id", a.orgId)
        .order("name"),
      loadNavContext(a.client, a.orgId, a.user.id),
    ]);
  const teamName = new Map((teamRows.data ?? []).map((t) => [t.id, t.name]));
  // Mirrors private.can_edit_base so nothing is offered that the database
  // refuses: general bases are Admin or Coordinación Responsable; team bases are
  // Admin or that team's Responsable.
  const generalBases =
    Boolean(nav?.admin) || nav?.programLevel === "responsible";
  const canEditBase = (teamId: string | null) =>
    teamId
      ? Boolean(nav?.admin) ||
        Boolean(
          nav?.areas.some(
            (x) => x.teamId === teamId && x.level === "responsible",
          ),
        )
      : generalBases;
  const baseTeams = (teamRows.data ?? []).filter((t) => canEditBase(t.id));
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
  const meetingOptions = meetingList.map((meeting) => (
    <option key={meeting.id} value={meeting.id}>
      {dateLabel(meeting.date)} · {meeting.title}
    </option>
  ));
  const updatable = meetingList.filter(
    (meeting) =>
      meeting.status !== "finished" &&
      meeting.status !== "cancelled" &&
      !(meeting.published_revision_id && meeting.draft_revision_id),
  );
  const templateRows: SheetRow[] = (templates.data ?? []).map((row) => ({
    id: row.id,
    label: row.name,
    title: row.name,
    detail: templateSummaryLabel(row.definition_json),
    content: (
      <>
        <form action={renameTemplate} className="field-grid">
          <RequiredLegend />
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="version" value={row.definition_version} />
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
          <SubmitButton variant="outline">Renombrar</SubmitButton>
        </form>
        <form action={replaceTemplateDefinition} className="field-grid">
          <input type="hidden" name="id" value={row.id} />
          <input type="hidden" name="version" value={row.definition_version} />
          <label className="field">
            <RequiredLabel>Actualizar desde una reunión</RequiredLabel>
            <select name="meetingId" required defaultValue="">
              <option value="" disabled>
                Elegí una reunión
              </option>
              {meetingOptions}
            </select>
          </label>
          <SubmitButton variant="outline" className="catalog-template-action">
            Actualizar plantilla
          </SubmitButton>
        </form>
        <details>
          <summary>Aplicar a reuniones existentes</summary>
          <form action={applyTemplateSelected} className="field-grid">
            <input type="hidden" name="id" value={row.id} />
            <input
              type="hidden"
              name="version"
              value={row.definition_version}
            />
            <p className="muted">Se reemplaza su contenido. Hasta 20.</p>
            <div role="group" aria-label="Reuniones para actualizar">
              {updatable.map((meeting) => (
                <label className="check-row" key={meeting.id}>
                  <input
                    type="checkbox"
                    name="targets"
                    value={`${meeting.id}:${meeting.version}`}
                  />{" "}
                  {dateLabel(meeting.date)} · {meeting.title}{" "}
                  {meeting.published_revision_id
                    ? "(publicada; crea borrador)"
                    : "(borrador)"}
                </label>
              ))}
            </div>
            <label className="check-row">
              <input type="checkbox" name="confirm" value="yes" required /> Voy
              a revisar los borradores
              <RequiredMark />
            </label>
            <SubmitButton variant="outline">Crear borradores</SubmitButton>
          </form>
        </details>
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
          <SubmitButton variant="danger">Eliminar plantilla</SubmitButton>
        </ConfirmForm>
      </>
    ),
  }));
  const typeNameForm = (row?: { id: string; name: string }) => (
    <form action={saveMeetingType} className="field-grid">
      <RequiredLegend />
      {row && <input type="hidden" name="id" value={row.id} />}
      <label className="field">
        <RequiredLabel>Nombre del tipo</RequiredLabel>
        <input
          name="name"
          defaultValue={row?.name}
          minLength={2}
          maxLength={80}
          required
        />
      </label>
      <SubmitButton variant="outline">
        {row ? "Renombrar" : "Crear tipo de reunión"}
      </SubmitButton>
    </form>
  );
  const meetingTypeRows: SheetRow[] = [
    ...(meetingTypes.data ?? []).map((row) => ({
      id: row.id,
      label: row.name,
      title: row.name,
      content: (
        <>
          {typeNameForm(row)}
          <ConfirmForm
            action={deleteMeetingType}
            confirm={{
              title: "¿Eliminar este tipo de reunión?",
              description: "No se puede deshacer.",
              confirmLabel: "Eliminar tipo",
            }}
          >
            <input type="hidden" name="id" value={row.id} />
            <SubmitButton variant="danger">Eliminar tipo</SubmitButton>
          </ConfirmForm>
        </>
      ),
    })),
    {
      id: "new-type",
      label: "+ Nuevo tipo",
      title: "Nuevo tipo de reunión",
      content: typeNameForm(),
    },
  ];
  const baseForm = (base?: {
    id: string;
    name: string;
    weekdays: number[];
    start: string;
  }) => (
    <form action={saveMeetingBase} className="field-grid">
      <RequiredLegend />
      {base && <input type="hidden" name="id" value={base.id} />}
      <label className="field">
        <RequiredLabel>Nombre</RequiredLabel>
        <input name="name" defaultValue={base?.name} maxLength={120} required />
      </label>
      <fieldset className="field weekday-row">
        <legend>Días</legend>
        {WEEKDAYS.map((d, i) => (
          <label key={d} className="check-row">
            <input
              type="checkbox"
              name="weekday"
              value={i}
              defaultChecked={base?.weekdays.includes(i)}
            />{" "}
            {d}
          </label>
        ))}
      </fieldset>
      <label className="field">
        <RequiredLabel>Hora de inicio</RequiredLabel>
        <input
          type="time"
          name="start"
          defaultValue={base?.start ?? "10:00"}
          required
        />
      </label>
      {!base && (
        <label className="field">
          Alcance
          <select name="teamId" defaultValue={generalBases ? "" : undefined}>
            {generalBases && (
              <option value="">General (todo el programa)</option>
            )}
            {baseTeams.map((t) => (
              <option key={t.id} value={t.id}>
                Solo {t.name}
              </option>
            ))}
          </select>
        </label>
      )}
      <SubmitButton variant="outline">
        {base ? "Guardar cambios" : "Crear"}
      </SubmitButton>
    </form>
  );
  const baseRows: SheetRow[] = (bases.data ?? []).map((b) => {
    const days = (b.weekdays as number[]).map((d) => WEEKDAYS[d]).join(", ");
    const start = String(b.start_local_time).slice(0, 5);
    const scope = b.team_id
      ? `Solo ${teamName.get(b.team_id) ?? "equipo"}`
      : "General";
    return {
      id: b.id,
      label: b.name,
      title: b.name,
      detail: [days, start, scope, b.archived_at ? "Archivada" : ""]
        .filter(Boolean)
        .join(" · "),
      content: canEditBase(b.team_id) ? (
        <>
          {baseForm({
            id: b.id,
            name: b.name,
            weekdays: b.weekdays as number[],
            start,
          })}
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
        </>
      ) : undefined,
    };
  });
  if (generalBases || baseTeams.length > 0)
    baseRows.push({
      id: "new-base",
      label: "+ Nueva reunión habitual",
      title: "Nueva reunión habitual",
      content: baseForm(),
    });
  const activityRows: SheetRow[] = [
    ...(types.data ?? []).map((row) => {
      const fields = z.array(fieldDefinition).parse(row.field_schema_json);
      return {
        id: row.id,
        label: row.name,
        title: row.name,
        detail: fields.length
          ? `${fields.length} ${fields.length === 1 ? "campo" : "campos"}`
          : undefined,
        content: (
          <>
            <BlockTypeForm
              initial={{
                id: row.id,
                name: row.name,
                version: row.version,
                fields,
              }}
            />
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
              <SubmitButton variant="danger">Eliminar tipo</SubmitButton>
            </ConfirmForm>
          </>
        ),
      };
    }),
    {
      id: "new-activity-type",
      label: "+ Nuevo tipo de actividad",
      title: "Nuevo tipo de actividad",
      content: <BlockTypeForm />,
    },
  ];
  const blockTemplateRows: SheetRow[] = (blockTemplates.data ?? []).map(
    (row) => ({
      id: row.id,
      label: row.name,
      title: row.name,
      content: (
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
      ),
    }),
  );
  return (
    <>
      <Link className="back-link" href="/cronograma">
        <ChevronLeft size={18} aria-hidden="true" />
        Cronograma
      </Link>
      <div className="page-heading">
        <div>
          <h1>Ajustes de reuniones</h1>
        </div>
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
        params.base) && (
        <p className="notice" role="status">
          Cambio guardado.
        </p>
      )}
      {view === "reuniones" && (
        <>
          <section className="panel">
            <h2>Plantillas de reunión</h2>
            {templateRows.length > 0 ? (
              <PersonSheetRows rows={templateRows} />
            ) : (
              <p className="muted">Todavía no hay plantillas.</p>
            )}
          </section>
          <section className="panel">
            <h2>Tipos de reunión</h2>
            <PersonSheetRows rows={meetingTypeRows} />
          </section>
          {!bases.error && baseRows.length > 0 && (
            <section className="panel">
              <h2>Reuniones habituales</h2>
              <PersonSheetRows rows={baseRows} />
            </section>
          )}
          <details className="page-help">
            <summary>Cómo funciona</summary>
            <dl className="facts">
              <dt>Plantillas</dt>
              <dd>
                Se crean desde el editor, con «Guardar como plantilla». Los
                cambios valen para reuniones nuevas y sus confirmaciones
                empiezan de cero.
              </dd>
              <dt>Aplicar a existentes</dt>
              <dd>
                Si alguna cambió, no se modifica ninguna. Responsables y
                confirmaciones quedan solo en actividades con igual nombre y
                tipo; las asignaciones anteriores van al historial. Una
                publicada mantiene su versión y recibe un borrador; si ya tiene
                uno abierto, no aparece.
              </dd>
              <dt>Tipos de reunión</dt>
              <dd>Se eligen en «Tipo» al crear una reunión.</dd>
              <dt>Reuniones habituales</dt>
              <dd>
                Sirven para consultar disponibilidad y se pueden elegir en
                «Nueva reunión»; no crean reuniones solas. Editarlas no cambia
                las consultas ya enviadas.
              </dd>
            </dl>
          </details>
        </>
      )}
      {view === "tipos" && (
        <>
          <section className="panel">
            <h2>Tipos de actividad</h2>
            <PersonSheetRows rows={activityRows} />
          </section>
          {!blockTemplates.error && blockTemplateRows.length > 0 && (
            <section className="panel">
              <h2>Plantillas de bloque</h2>
              <PersonSheetRows rows={blockTemplateRows} />
            </section>
          )}
          <details className="page-help">
            <summary>Cómo funciona</summary>
            <dl className="facts">
              <dt>Tipos de actividad</dt>
              <dd>Editarlos no reescribe las actividades ya creadas.</dd>
              <dt>Plantillas de bloque</dt>
              <dd>
                Se crean en el editor, con «Guardar como plantilla de bloque».
                Cambiar una parte en una reunión no cambia la plantilla.
              </dd>
            </dl>
          </details>
        </>
      )}
    </>
  );
}
