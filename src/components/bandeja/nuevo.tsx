import { OpenSheetButton, SheetDialog } from "@/components/account-sheet";
import { NuevoChoice } from "@/components/bandeja/nuevo-choice";
import {
  loadNoteSheetData,
  NewNoteSheet,
} from "@/components/notes/new-note-form";
import {
  loadRequestSheetData,
  NewRequestSheet,
} from "@/components/requests/new-request-form";
import type { BandejaAccess } from "@/lib/bandeja-lectura";

/** What the button needs, so the page can ask for it with its own reads. */
export const loadNuevo = (access: BandejaAccess) =>
  Promise.all([
    loadNoteSheetData(access.client, access.orgId),
    loadRequestSheetData(access.client, access.orgId),
  ]);

/**
 * The button on top of the Bandeja. Who can send comes from the database, like
 * the old screens: team_note_candidates for notes, pastor_recipients for
 * requests. A failed read hides that option; none left, no button.
 */
export async function BandejaNuevo({
  access,
  read = loadNuevo(access),
}: {
  access: BandejaAccess;
  read?: ReturnType<typeof loadNuevo>;
}) {
  const [notes, requests] = await read;
  const both = notes.canSend && requests.canSend;
  const only = notes.canSend ? "nueva-nota" : "nuevo-pedido";
  return (
    <>
      {(notes.canSend || requests.canSend) && (
        <OpenSheetButton
          target={both ? "sheet-nuevo" : `sheet-${only}`}
          className="button button-outline"
        >
          {both ? "+ Nuevo" : notes.canSend ? "+ Nota" : "+ Pedido"}
        </OpenSheetButton>
      )}
      {both && (
        <SheetDialog id="nuevo" title="¿Qué querés mandar?">
          <NuevoChoice />
        </SheetDialog>
      )}
      {notes.canSend && <NewNoteSheet userId={access.user.id} data={notes} />}
      {requests.canSend && (
        <NewRequestSheet userId={access.user.id} data={requests} />
      )}
    </>
  );
}
