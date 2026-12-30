import { KeepForm } from "@/components/keep-form";
import { ActivityDot } from "@/components/activity-capsule";
import { TeamCustomFields } from "@/components/editor/team-custom-fields";
import { TeamResponsibles } from "@/components/editor/team-responsibles";
import { SubmitButton } from "@/components/submit-button";
import { RequiredLabel } from "@/components/ui/required";
import { safeUrl } from "@/lib/editor/model";
import { teamNoteLabel, teamNoteReaders } from "@/lib/editor/team-note";
import type { TeamNotes } from "@/lib/staffing/team-notes-board";
import {
  addTeamLink,
  removeTeamLink,
  saveTeamNotes,
} from "@/app/(interno)/cronograma/[id]/equipos/[teamId]/actions";
import { MomentFold } from "./moment-fold";
import { BackField, type Back } from "./personas-back";

type Block = TeamNotes["snapshot"]["blocks"][number];

/** What the closed row says the moment already has. */
function loaded(block: Block, people: number) {
  const parts = [
    block.notes.trim() ? "Nota cargada" : null,
    Object.values(block.customFields).some((v) => v !== null && v !== "")
      ? "campos cargados"
      : null,
    people
      ? `${people} ${people === 1 ? "responsable" : "responsables"}`
      : null,
    block.resources.length
      ? `${block.resources.length} ${block.resources.length === 1 ? "enlace" : "enlaces"}`
      : null,
  ].filter(Boolean);
  return parts.length ? parts.join(" · ") : "Sin cargar";
}

/**
 * The blocks of one team in a meeting, one fold each: team note, custom
 * fields, responsibles (only for who may assign) and links. Saving makes a draft.
 */
export function PersonasTeamNotes({
  id,
  teamId,
  team,
  notes,
  openMoment,
  availabilityException = false,
  linkDraft,
  back,
}: {
  id: string;
  teamId: string;
  /** Its name: the color of the activities. */
  team?: string;
  notes: TeamNotes;
  /** Position of the block to leave open: the one just saved. */
  openMoment?: string;
  availabilityException?: boolean;
  /** A link that was refused: what was typed, to show it again with the reason. */
  linkDraft?: { title: string; url: string };
  back?: Back;
}) {
  const { snapshot, responsibles } = notes;
  const canEdit = snapshot.canEdit;
  if (!snapshot.blocks.length)
    return (
      <p className="muted">
        Esta reunión no tiene actividades asignadas a tu equipo.
      </p>
    );
  return (
    <div className="fold-list" id={`contenido-${teamId}`}>
      {snapshot.blocks.map((block, moment) => (
        <MomentFold
          key={block.id}
          startOpen={
            snapshot.blocks.length === 1 || openMoment === String(moment)
          }
        >
          <summary>
            <ActivityDot name={block.name} teams={[team]} />
            <span className="tap-row-text">
              <strong>{block.name}</strong>
              <small>
                {loaded(
                  block,
                  responsibles?.blocks.find((b) => b.id === block.id)
                    ?.responsibles.length ?? 0,
                )}
              </small>
            </span>
          </summary>
          <div className="fold-body">
            {canEdit ? (
              <KeepForm action={saveTeamNotes} className="editor-fields">
                <input type="hidden" name="meetingId" value={id} />
                <BackField back={back} />
                <input type="hidden" name="teamId" value={teamId} />
                <input type="hidden" name="blockId" value={block.id} />
                <input type="hidden" name="moment" value={moment} />
                <input type="hidden" name="version" value={snapshot.version} />
                <label className="field">
                  {teamNoteLabel(true)}
                  <textarea
                    name="notes"
                    aria-label={teamNoteLabel(true)}
                    aria-describedby={`nota-equipo-${block.id}`}
                    defaultValue={block.notes}
                    maxLength={12000}
                    rows={4}
                  />
                </label>
                <p id={`nota-equipo-${block.id}`} className="muted">
                  {teamNoteReaders(true, team)}
                </p>
                <SubmitButton variant="outline">Guardar nota</SubmitButton>
              </KeepForm>
            ) : (
              <div className="editor-fields">
                <h3>{teamNoteLabel(true)}</h3>
                <p className="muted">
                  {block.notes || "Sin nota para el equipo."}
                </p>
              </div>
            )}
            {canEdit && (
              <TeamCustomFields
                key={`${block.id}-${snapshot.version}`}
                meetingId={id}
                teamId={teamId}
                blockId={block.id}
                moment={moment}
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
                moment={moment}
                data={responsibles}
                availabilityException={availabilityException}
              />
            )}
            <div className="editor-fields">
              <h3>Enlaces</h3>
              {!block.resources.length && <p className="muted">Sin enlaces.</p>}
              <ul className="member-list">
                {block.resources.map((resource) => (
                  <li key={resource.id}>
                    {resource.url && safeUrl.safeParse(resource.url).success ? (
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
                        <summary>
                          Quitar
                          <span className="visually-hidden">
                            {" "}
                            {resource.title}
                          </span>
                        </summary>
                        <KeepForm action={removeTeamLink}>
                          <input type="hidden" name="meetingId" value={id} />
                          <BackField back={back} />
                          <input type="hidden" name="teamId" value={teamId} />
                          <input
                            type="hidden"
                            name="blockId"
                            value={block.id}
                          />
                          <input type="hidden" name="moment" value={moment} />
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
                            Confirmar quitar enlace
                          </SubmitButton>
                        </KeepForm>
                      </details>
                    )}
                  </li>
                ))}
              </ul>
              {canEdit && (
                <details
                  open={
                    linkDraft && openMoment === String(moment)
                      ? true
                      : undefined
                  }
                >
                  <summary>+ Enlace</summary>
                  <KeepForm action={addTeamLink} className="editor-fields">
                    <input type="hidden" name="meetingId" value={id} />
                    <BackField back={back} />
                    <input type="hidden" name="teamId" value={teamId} />
                    <input type="hidden" name="blockId" value={block.id} />
                    <input type="hidden" name="moment" value={moment} />
                    <input
                      type="hidden"
                      name="version"
                      value={snapshot.version}
                    />
                    <label className="field">
                      <RequiredLabel>Nombre del enlace</RequiredLabel>
                      <input
                        name="title"
                        required
                        maxLength={200}
                        defaultValue={
                          openMoment === String(moment)
                            ? linkDraft?.title
                            : undefined
                        }
                      />
                    </label>
                    <label className="field">
                      <RequiredLabel>URL HTTPS</RequiredLabel>
                      <input
                        name="url"
                        type="url"
                        required
                        maxLength={2048}
                        placeholder="https://..."
                        defaultValue={
                          openMoment === String(moment)
                            ? linkDraft?.url
                            : undefined
                        }
                        aria-invalid={
                          linkDraft && openMoment === String(moment)
                            ? true
                            : undefined
                        }
                      />
                      {linkDraft && openMoment === String(moment) && (
                        <small className="field-error" role="alert">
                          El enlace tiene que empezar con https://
                        </small>
                      )}
                    </label>
                    <SubmitButton variant="outline">
                      Agregar enlace
                    </SubmitButton>
                  </KeepForm>
                </details>
              )}
            </div>
          </div>
        </MomentFold>
      ))}
    </div>
  );
}
