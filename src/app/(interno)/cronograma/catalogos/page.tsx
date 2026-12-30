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
import { MeetingBaseForm } from "@/components/catalog/meeting-base-form";
import { KeepForm } from "@/components/keep-form";
import { TapList, TapRow } from "@/components/tap-row";
import { DropFlags } from "@/components/drop-flags";
import { WEEKDAYS } from "@/lib/meeting-base-input";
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
import { permissionAsker } from "@/lib/permission-rpc";

const messages: Record<string, string> = {
  "sin-reunion": "Elegí una reunión.",
  datos: "Los datos enviados no son válidos.",
  confirmar: "Confirmá el cambio para continuar.",
  conflicto: "Otro cambio modificó este registro. Recargá y reintentá.",
  guardar: "No se pudo guardar el cambio.",
  uso: "No se puede eliminar: puede estar en uso por una reunión.",
  reunion: "No se pudo cargar la reunión para la plantilla.",
  permiso: "No tenés permiso para este cambio.",
};
// CRONO-13: page size of the meeting list below; the page says when it cut it.
const MEETINGS_LIMIT = 100;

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
    volver?: string;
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
        .select(
          "id,name,team_id,weekdays,start_local_time,archived_at,title,meeting_type_id,template_id,meeting_base_teams(team_id)",
        )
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
      loadNavContext(a.client, a.orgId, a.user.id, permissionAsker(a.client)),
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
  const view = params.vista === "tipos" || params.tipo ? "tipos" : "reuniones";
  // Closed list: «Nueva reunión» is the only other screen that sends here.
  const fromNew = params.volver === "nueva";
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
        <KeepForm action={renameTemplate} className="field-grid">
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
        </KeepForm>
        <ConfirmForm
          action={replaceTemplateDefinition}
          className="field-grid"
          confirm={{
            title: "¿Reemplazar el contenido de la plantilla?",
            description:
              "Las actividades guardadas se cambian por las de la reunión elegida. No se puede deshacer.",
            confirmLabel: "Reemplazar",
            destructive: true,
          }}
        >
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
        </ConfirmForm>
        <details>
          <summary>Aplicar a reuniones existentes</summary>
          <KeepForm action={applyTemplateSelected} className="field-grid">
            <input type="hidden" name="id" value={row.id} />
            <input
              type="hidden"
              name="version"
              value={row.definition_version}
            />
            <p className="muted">
              Se reemplazan las actividades de las reuniones elegidas. Hasta 20.
            </p>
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
          </KeepForm>
        </details>
        <ConfirmForm
          action={deleteTemplate}
          confirm={{
            title: "¿Eliminar esta plantilla?",
            description:
              "No se puede deshacer. Las reuniones ya creadas con ella no cambian.",
            confirmLabel: "Eliminar plantilla",
            destructive: true,
          }}
        >
          <input type="hidden" name="id" value={row.id} />
          <SubmitButton variant="danger">Eliminar plantilla</SubmitButton>
        </ConfirmForm>
      </>
    ),
  }));
  const typeNameForm = (row?: { id: string; name: string }) => (
    <KeepForm action={saveMeetingType} className="field-grid">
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
    </KeepForm>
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
              destructive: true,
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
  const baseForm = (
    base?: React.ComponentProps<typeof MeetingBaseForm>["base"],
  ) => (
    <MeetingBaseForm
      // Without its options a save would erase the stored defaults.
      defaults={
        meetingTypes.error || templates.error || teamRows.error
          ? undefined
          : {
              types: meetingTypes.data ?? [],
              templates: templates.data ?? [],
              teams: teamRows.data ?? [],
            }
      }
      action={saveMeetingBase}
      base={base}
      scope={{ general: generalBases, teams: baseTeams }}
      from={fromNew ? "nueva" : undefined}
    />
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
            title: b.title as string | null,
            meetingTypeId: b.meeting_type_id as string | null,
            templateId: b.template_id as string | null,
            teamIds: (
              (b.meeting_base_teams ?? []) as { team_id: string }[]
            ).map((t) => t.team_id),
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
                destructive: true,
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
            title: "¿Eliminar esta plantilla de actividad?",
            description: "No se puede deshacer.",
            confirmLabel: "Eliminar",
            destructive: true,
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
      <Link
        className="back-link"
        href={fromNew ? "/cronograma/nueva" : "/cronograma"}
      >
        <ChevronLeft size={18} aria-hidden="true" />
        {fromNew ? "Nueva reunión" : "Reuniones"}
      </Link>
      <div className="page-heading">
        <div>
          <h1>Ajustes de reuniones</h1>
        </div>
      </div>
      <nav className="section-tabs" aria-label="Ajustes de reuniones">
        <Link
          href={`/cronograma/catalogos${fromNew ? "?volver=nueva" : ""}`}
          aria-current={view === "reuniones" ? "page" : undefined}
        >
          Reuniones
        </Link>
        <Link
          href={`/cronograma/catalogos?vista=tipos${fromNew ? "&volver=nueva" : ""}`}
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
      {generalBases && meetingsCut && (
        <p className="notice" role="status">
          Las listas de reuniones muestran solo las {MEETINGS_LIMIT} más
          recientes; las anteriores no aparecen para elegir acá.
        </p>
      )}
      {(params.tipo ||
        params.plantilla ||
        params.tipoReunion ||
        params.base) && (
        <>
          <p className="notice" role="status">
            Cambio guardado.
          </p>
          <DropFlags
            names={["tipo", "plantilla", "tipoReunion", "base"]}
            keep={view === "tipos" ? { vista: "tipos" } : {}}
          />
        </>
      )}
      {view === "reuniones" && (
        <>
          {generalBases && (
            <section className="panel">
              <h2>Plantillas de reunión</h2>
              {templateRows.length > 0 ? (
                <PersonSheetRows rows={templateRows} />
              ) : (
                <>
                  <p className="muted">Todavía no hay plantillas.</p>
                  <Link
                    className="button button-primary"
                    href="/cronograma/nueva?ejemplo=1"
                  >
                    Usar el ejemplo «Culto dominical»
                  </Link>
                </>
              )}
              <TapList label="Nueva plantilla">
                <TapRow
                  href="/cronograma/catalogos/plantilla-nueva"
                  title="+ Plantilla en blanco"
                />
              </TapList>
            </section>
          )}
          <section className="panel">
            <h2>Tipos de reunión</h2>
            <PersonSheetRows rows={meetingTypeRows} />
          </section>
          {!bases.error && baseRows.length > 0 && (
            <section className="panel">
              <h2>Reuniones habituales</h2>
              {!bases.data?.length && (
                <p className="muted">
                  Guardá título, día, hora y equipos de una reunión que se
                  repite, para no cargarlos cada vez.
                </p>
              )}
              <PersonSheetRows rows={baseRows} />
            </section>
          )}
          <details className="page-help">
            <summary>Cómo funciona</summary>
            <dl className="facts">
              {generalBases && (
                <>
                  <dt>Plantillas</dt>
                  <dd>
                    Se crean acá o desde el editor, con «Guardar como
                    plantilla». Los cambios valen para las reuniones nuevas, que
                    empiezan sin confirmaciones.
                  </dd>
                  <dt>Aplicar a reuniones existentes</dt>
                  <dd>
                    Si una de las elegidas cambió mientras tanto, no se aplica
                    en ninguna.
                  </dd>
                  <dt>Responsables</dt>
                  <dd>
                    Siguen, con su respuesta, solo donde la actividad tiene el
                    mismo nombre y tipo. Los demás quedan en el historial.
                  </dd>
                  <dt>Reuniones publicadas</dt>
                  <dd>
                    No cambian hasta que publiques el borrador. Si ya tienen
                    uno, no aparecen en la lista.
                  </dd>
                </>
              )}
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
              <h2>Plantillas de actividad</h2>
              <PersonSheetRows rows={blockTemplateRows} />
            </section>
          )}
          <details className="page-help">
            <summary>Cómo funciona</summary>
            <dl className="facts">
              <dt>Tipos de actividad</dt>
              <dd>Editarlos no reescribe las actividades ya creadas.</dd>
              <dt>Plantillas de actividad</dt>
              <dd>
                Se crean en el editor, con «Guardar como plantilla de
                actividad». Cambiar una parte en una reunión no cambia la
                plantilla.
              </dd>
            </dl>
          </details>
        </>
      )}
    </>
  );
}
