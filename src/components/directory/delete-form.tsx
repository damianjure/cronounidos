import { SubmitButton } from "@/components/submit-button";
import { deleteDirectoryItem } from "@/app/(interno)/personas/actions";

export function DeleteForm({
  kind,
  id,
  teamId,
  bare = false,
}: {
  kind: "people" | "teams" | "roles";
  id: string;
  teamId?: string | null;
  /** Without the accordion, for a sheet that already is the «Eliminar» step. */
  bare?: boolean;
}) {
  const body = (
    <>
      <p className="muted">
        No se puede deshacer. Si ya está en uso, desactivalo desde Editar.
      </p>
      <form action={deleteDirectoryItem}>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="teamId" value={teamId ?? ""} />
        <SubmitButton variant="danger">Confirmar eliminación</SubmitButton>
      </form>
    </>
  );
  if (bare) return body;
  return (
    <details>
      <summary>Eliminar</summary>
      {body}
    </details>
  );
}
