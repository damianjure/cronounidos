const ERRORS: Record<string, string> = {
  cambio:
    "Los cargos de esta persona cambiaron mientras tenías la ficha abierta. No se guardó nada: revisá cómo quedaron y volvé a intentar.",
  derivado:
    "Ese permiso viene del cargo de la persona en el equipo. Cambialo en su ficha, no acá.",
  limite:
    "Ese equipo ya tiene 4 Responsables, el máximo. No se guardó nada: quitá uno y volvé a intentar.",
  ficha:
    "No se guardó el acceso. Revisá que la cuenta siga aprobada y vinculada a esta ficha, y volvé a intentar.",
  confirmar: "Confirmá el cambio para continuar.",
  responsable: "Es Responsable de este equipo: lo puede quitar un Admin.",
  "ultimo-admin":
    "No se puede quitar el último permiso de Admin: dejá a otra persona aprobada como Admin y volvé a intentar.",
};

const DONE: Record<string, string> = {
  "equipo-creado": "Equipo creado.",
  rol: "Rol guardado.",
  sumada: "Persona sumada al equipo.",
  quitada: "Persona quitada del equipo.",
  suspendido: "Acceso suspendido.",
  propuesta: "Propuesta enviada. Es responsable cuando la acepte.",
  "sin-cambios": "No había cambios para guardar.",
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
            "No se completó la operación. Revisá los datos y reintentá."}
          {["membresia", "membresia-huerfana"].includes(error) &&
            " No se pudo comprobar a qué equipos pertenece. Por seguridad no se borró la cuenta. Revisalo antes de reintentar."}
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
          {DONE[ok] ?? "Operación completada."}
        </p>
      )}
    </>
  );
}
