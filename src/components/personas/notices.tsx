const ERRORS: Record<string, string> = {
  derivado:
    "Ese permiso viene del cargo de la persona en el equipo. Cambialo en su ficha, no acá.",
  "ultimo-admin":
    "No se puede quitar el último permiso de Admin: dejá a otra persona aprobada como Admin y volvé a intentar.",
};

// The notices that the account actions (approve, suspend, permissions) leave in
// the address when they redirect back.
export function PersonasNotices({
  error,
  ok,
}: {
  error?: string;
  ok?: string;
}) {
  return (
    <>
      {error && (
        <p role="alert" className="notice error">
          {ERRORS[error] ??
            `No se completó la operación (${error}). Revisá los datos y la configuración.`}
          {["membresia", "membresia-huerfana"].includes(error) &&
            " No se pudo verificar la membresía. La cuenta de Auth se conservó por seguridad: revisá su membresía en Supabase antes de reintentar. No elimines una cuenta preexistente."}
        </p>
      )}
      {ok === "eliminada" && (
        <p role="status" className="notice">
          Cuenta eliminada. Se bloqueó el ingreso y se borraron los datos de
          perfil; la persona, sus asignaciones y su historial se conservan.
        </p>
      )}
      {ok && ok !== "1" && ok !== "eliminada" && (
        <p role="status" className="notice">
          Operación completada.
        </p>
      )}
    </>
  );
}
