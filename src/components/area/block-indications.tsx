import { ActivityDot } from "@/components/activity-capsule";
import { SideForm } from "@/components/side-form";
import { SubmitButton } from "@/components/submit-button";
import { TeamBlockList } from "@/components/team/team-desk";
import { messages } from "@/components/area/area-messages";
import type { indicationRows } from "@/lib/area-prep";
import type { z } from "zod";
import { saveAreaIndication } from "@/app/(interno)/mi-area/actions";

/** «Indicaciones por actividad»: the general one and the team's own. */
export function BlockIndications({
  meeting,
  team,
  blocks,
  indications,
  canManage,
  savedBlock,
}: {
  meeting: string;
  team: string;
  blocks: z.ZodSafeParseResult<{ blockKey: string; name: string }[]>;
  indications: z.ZodSafeParseResult<z.infer<typeof indicationRows>>;
  canManage: boolean;
  savedBlock?: string;
}) {
  return (
    <section className="panel area-blocks" aria-labelledby="ind-title">
      <h2 id="ind-title">Indicaciones por actividad</h2>
      {!blocks.success || !indications.success ? (
        <p className="muted" role="status">
          No pudimos cargar las indicaciones.
        </p>
      ) : (
        <TeamBlockList
          items={blocks.data.map((block) => {
            const general = indications.data.find(
              (i) => i.blockKey === block.blockKey && i.teamId === null,
            );
            const own = indications.data.find(
              (i) => i.blockKey === block.blockKey && i.teamId === team,
            );
            return {
              key: block.blockKey,
              hasText: Boolean(general || own),
              saved: block.blockKey === savedBlock,
              children: (
                <>
                  <summary>
                    <ActivityDot name={block.name} />
                    <span>{block.name}</span>
                    {own && (
                      <span className="st" data-tone="neutral">
                        Con indicación
                      </span>
                    )}
                    {own && (
                      <span className="wide-only block-fold-text">
                        {own.body}
                      </span>
                    )}
                  </summary>
                  {block.blockKey === savedBlock && (
                    <p role="status" className="notice">
                      {messages["ok=indicacion"]}
                    </p>
                  )}
                  <p>
                    <strong>General:</strong>{" "}
                    {general ? (
                      <>
                        {general.body}{" "}
                        <small className="muted">
                          · {general.updatedByName ?? "autor sin registrar"}
                        </small>
                      </>
                    ) : (
                      <span className="muted">Sin indicación</span>
                    )}
                  </p>
                  {canManage ? (
                    <SideForm
                      action={saveAreaIndication}
                      savedText={messages["ok=indicacion"]}
                    >
                      <input type="hidden" name="meeting" value={meeting} />
                      <input type="hidden" name="team" value={team} />
                      <input
                        type="hidden"
                        name="block"
                        value={block.blockKey}
                      />
                      <label className="field">
                        Indicación de tu equipo
                        <input
                          name="body"
                          maxLength={140}
                          defaultValue={own?.body ?? ""}
                        />
                      </label>
                      {own && (
                        <small className="muted">
                          Editada por {own.updatedByName ?? "—"}
                        </small>
                      )}
                      <SubmitButton variant="outline">Guardar</SubmitButton>
                    </SideForm>
                  ) : (
                    <p>
                      <strong>Tu equipo:</strong>{" "}
                      {own ? (
                        <>
                          {own.body}{" "}
                          <small className="muted">
                            · {own.updatedByName ?? "—"}
                          </small>
                        </>
                      ) : (
                        <span className="muted">Sin indicación</span>
                      )}
                    </p>
                  )}
                </>
              ),
            };
          })}
        />
      )}
    </section>
  );
}
