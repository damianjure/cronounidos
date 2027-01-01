const MEMBERSHIP =
  "No se borró la cuenta: no pudimos ver a qué equipos pertenece. Reintentá.";

export const ROLE_IN_USE =
  "Esta función está en uso y no se puede eliminar. Podés desactivarla desde Editar.";

const ERRORS: Record<string, string> = {
  "rol-uso": ROLE_IN_USE,
  membresia: MEMBERSHIP,
  "membresia-huerfana": MEMBERSHIP,
  cambio:
    "No se guardó: los cargos cambiaron mientras tenías la ficha abierta. Revisalos y reintentá.",
  derivado:
    "Ese permiso viene del cargo de la persona en el equipo. Cambialo en su ficha, no acá.",
  limite:
    "Ese equipo ya tiene 4 Responsables, el máximo. No se guardó nada: quitá uno y reintentá.",
  ficha:
    "No se guardó el acceso. Revisá que la cuenta siga aprobada y reintentá.",
  "sin-equipo": "No se aprobó: elegí en qué equipo sirve.",
  confirmar: "Confirmá el cambio para continuar.",
  revision: "No se cerró el pedido. Reintentá.",
  responsable:
    "Solo Admin puede quitar a un Responsable o a alguien con una propuesta pendiente.",
  "ultimo-admin":
    "Tiene que quedar al menos un Admin. Nombrá a otra persona primero.",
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
        </p>
      )}
      {ok === "eliminada" && (
        <p role="status" className="notice">
          Cuenta eliminada. Ya no puede entrar. La persona y su historial se
          conservan.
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
