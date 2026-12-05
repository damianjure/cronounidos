import { TeamCustomFields } from "@/components/editor/team-custom-fields";
import { TeamResponsibles } from "@/components/editor/team-responsibles";
import { SubmitButton } from "@/components/submit-button";
import { RequiredLabel, RequiredLegend } from "@/components/ui/required";
import { safeUrl } from "@/lib/editor/model";
import type { TeamNotes } from "@/lib/staffing/team-notes-board";
import {
  addTeamLink,
  removeTeamLink,
  saveTeamNotes,
} from "@/app/(interno)/cronograma/[id]/equipos/[teamId]/actions";
import { BackField, type Back } from "./personas-back";

/**
 * The blocks of one team in a meeting: internal note, custom fields,
 * responsibles (only for who may assign) and links. Saving makes a draft.
 */
export function PersonasTeamNotes({
  id,
  teamId,
  notes,
  heading,
  level = 2,
  availabilityException = false,
  back,
}: {
  id: string;
  teamId: string;
  notes: TeamNotes;
  heading: string;
  level?: 2 | 3;
  availabilityException?: boolean;
  back?: Back;
}) {
  const { snapshot, responsibles } = notes;
  const canEdit = snapshot.canEdit;
  const Heading = level === 2 ? "h2" : "h3";
  const Sub = level === 2 ? "h3" : "h4";
  // Personas screen (level 3): one collapsible row per team; closed unless the
  // availability error came back, so the message is not hidden.
  const accordion = level === 3;
  const Wrap: React.ElementType = accordion ? "details" : "div";
  return (
    <section className="panel" id={`contenido-${teamId}`}>
      <Wrap
        {...(accordion
          ? { className: "team-accordion", open: availabilityException }
          : {})}
      >
        {accordion ? (
          <summary>
            <Heading>{heading}</Heading>
            <span className="muted">
              {snapshot.blocks.length}{" "}
              {snapshot.blocks.length === 1 ? "bloque" : "bloques"}
            </span>
          </summary>
        ) : (
          <Heading>{heading}</Heading>
        )}
        {!snapshot.blocks.length && (
          <p className="muted">
            Esta reunión no tiene bloques asignados a tu equipo.
          </p>
        )}
        {!canEdit && snapshot.blocks.length > 0 && (
          <p className="muted">
            Solo lectura: el contenido de este equipo lo edita su Responsable.
          </p>
        )}
        <ul className="member-list">
          {snapshot.blocks.map((block) => (
            <li key={block.id}>
              <Sub>{block.name}</Sub>
              {canEdit ? (
                <form action={saveTeamNotes} className="editor-fields">
                  <input type="hidden" name="meetingId" value={id} />
                  <BackField back={back} />
                  <input type="hidden" name="teamId" value={teamId} />
                  <input type="hidden" name="blockId" value={block.id} />
                  <input
                    type="hidden"
                    name="version"
                    value={snapshot.version}
                  />
                  <label className="field">
                    Nota interna
                    <textarea
                      name="notes"
                      defaultValue={block.notes}
                      maxLength={12000}
                      rows={4}
                    />
                  </label>
                  <SubmitButton variant="outline">Guardar nota</SubmitButton>
                </form>
              ) : (
                <div className="editor-fields">
                  <h4>Nota interna</h4>
                  <p className="muted">
                    {block.notes || "Sin nota interna cargada."}
                  </p>
                </div>
              )}
              {canEdit && (
                <TeamCustomFields
                  key={`${block.id}-${snapshot.version}`}
                  meetingId={id}
                  teamId={teamId}
                  blockId={block.id}
                  version={snapshot.version}
                  schema={block.fieldSchema}
                  initialValues={block.customFields}
                />
              )}
              {canEdit && responsibles && (
                <TeamResponsibles
                  meetingId={id}
                  teamId={teamId}
                  blockId={block.id}
                  data={responsibles}
                  availabilityException={availabilityException}
                />
              )}
              <div className="editor-fields">
                <h4>Recursos y enlaces</h4>
                {!block.resources.length && (
                  <p className="muted">
                    No hay recursos vinculados a este bloque.
                  </p>
                )}
                <ul className="member-list">
                  {block.resources.map((resource) => (
                    <li key={resource.id}>
                      {resource.url &&
                      safeUrl.safeParse(resource.url).success ? (
                        <a
                          href={resource.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          {resource.title}
                        </a>
                      ) : (
                        <span>{resource.title} (archivo privado)</span>
                      )}
                      {canEdit && (
                        <details>
                          <summary>Desvincular {resource.title}</summary>
                          <p className="muted">
                            Se quita solo del borrador de este bloque; el
                            recurso y la versión publicada se conservan.
                          </p>
                          <form action={removeTeamLink}>
                            <input type="hidden" name="meetingId" value={id} />
                            <BackField back={back} />
                            <input type="hidden" name="teamId" value={teamId} />
                            <input
                              type="hidden"
                              name="blockId"
                              value={block.id}
                            />
                            <input
                              type="hidden"
                              name="resourceId"
                              value={resource.id}
                            />
                            <input
                              type="hidden"
                              name="version"
                              value={snapshot.version}
                            />
                            <SubmitButton variant="outline">
                              Confirmar desvinculación
                            </SubmitButton>
                          </form>
                        </details>
                      )}
                    </li>
                  ))}
                </ul>
                {canEdit && (
                  <form action={addTeamLink} className="editor-fields">
                    <RequiredLegend />
                    <input type="hidden" name="meetingId" value={id} />
                    <BackField back={back} />
                    <input type="hidden" name="teamId" value={teamId} />
                    <input type="hidden" name="blockId" value={block.id} />
                    <input
                      type="hidden"
                      name="version"
                      value={snapshot.version}
                    />
                    <label className="field">
                      <RequiredLabel>Nombre del enlace</RequiredLabel>
                      <input name="title" required maxLength={200} />
                    </label>
                    <label className="field">
                      <RequiredLabel>URL HTTPS</RequiredLabel>
                      <input
                        name="url"
                        type="url"
                        required
                        maxLength={2048}
                        placeholder="https://..."
                      />
                    </label>
                    <SubmitButton variant="outline">
                      Agregar enlace
                    </SubmitButton>
                  </form>
                )}
              </div>
            </li>
          ))}
        </ul>
      </Wrap>
    </section>
  );
}
