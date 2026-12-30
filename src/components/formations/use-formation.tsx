import { KeepForm } from "@/components/keep-form";
import { consultFormation } from "@/app/(interno)/mi-area/equipo/actions";
import { OpenSheetButton, SheetDialog } from "@/components/account-sheet";
import { SubmitButton } from "@/components/submit-button";
import { PostWarnings } from "@/components/team/post-warnings";
import type { TeamFormation } from "@/lib/formations";

/**
 * «Usar una formación»: asks a formation the usual availability question for
 * the chosen meeting. Nobody is assigned here; who says «puedo» takes a free post.
 */
export function UseFormation({
  teamId,
  meeting,
  formations,
  freeRoles,
}: {
  teamId: string;
  meeting: { id: string; date: string };
  formations: TeamFormation[];
  /** Roles of the posts still free in this meeting, for the warnings. */
  freeRoles: string[];
}) {
  const usable = formations.filter((f) => f.members.length > 0);
  const source = {
    formations: Object.fromEntries(
      usable.map((f) => [f.id, f.members.map((x) => x.roleName)]),
    ),
  };
  return (
    <>
      <OpenSheetButton
        target="sheet-usar-formacion"
        className="button button-outline"
      >
        Usar una formación
      </OpenSheetButton>
      <SheetDialog id="usar-formacion" title="Usar una formación">
        <KeepForm action={consultFormation} className="field-grid">
          <input type="hidden" name="teamId" value={teamId} />
          <input type="hidden" name="meeting" value={meeting.id} />
          <input type="hidden" name="dates" value={meeting.date} />
          <input type="hidden" name="back" value="equipo" />
          <fieldset className="field">
            <legend>Formación</legend>
            {usable.map((f) => (
              <label key={f.id}>
                <input type="radio" name="formation" value={f.id} required />{" "}
                {f.name} · {f.members.length}{" "}
                {f.members.length === 1 ? "persona" : "personas"}
              </label>
            ))}
          </fieldset>
          <PostWarnings days={{ [meeting.date]: freeRoles }} source={source} />
          <p className="muted">
            Quien diga que puede queda en su puesto, si está libre.
          </p>
          <div>
            <SubmitButton pendingText="Consultando…">
              Consultar a la formación
            </SubmitButton>
          </div>
        </KeepForm>
      </SheetDialog>
    </>
  );
}
