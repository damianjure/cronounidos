import { SubmitButton } from "@/components/submit-button";
import { deleteDirectoryItem } from "@/app/(interno)/personas/actions";

export function DeleteForm({
  kind,
  id,
  teamId,
}: {
  kind: "people" | "teams" | "roles";
  id: string;
  teamId?: string | null;
}) {
  return (
    <details>
      <summary>Eliminar</summary>
      <p className="muted">
        No se puede deshacer. Si ya está en uso, desactivalo desde Editar.
      </p>
      <form action={deleteDirectoryItem}>
        <input type="hidden" name="kind" value={kind} />
        <input type="hidden" name="id" value={id} />
        <input type="hidden" name="teamId" value={teamId ?? ""} />
        <SubmitButton variant="danger">Confirmar eliminación</SubmitButton>
      </form>
    </details>
  );
}
