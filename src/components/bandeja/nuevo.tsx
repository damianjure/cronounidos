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

/**
 * The button on top of the Bandeja. Who can send comes from the database, like
 * the old screens: team_note_candidates for notes, pastor_recipients for
 * requests. A failed read hides that option; none left, no button.
 */
export async function BandejaNuevo({ access }: { access: BandejaAccess }) {
  const [notes, requests] = await Promise.all([
    loadNoteSheetData(access.client, access.orgId),
    loadRequestSheetData(access.client, access.orgId),
  ]);
  const both = notes.canSend && requests.canSend;
  const only = notes.canSend ? "nueva-nota" : "nuevo-pedido";
  return (
    <>
      {(notes.canSend || requests.canSend) && (
        <OpenSheetButton
          target={both ? "sheet-nuevo" : `sheet-${only}`}
          className="button button-primary"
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
