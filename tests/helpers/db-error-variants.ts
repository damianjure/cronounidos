import { DB_ERRORS, type DbErrorKey } from "@/lib/db-errors";

// Cómo llega `key` desde la base: con su código SQLSTATE, aunque el mensaje se
// haya reescrito. La app decide solo por el código; un error con el texto
// viejo y otro código (o ninguno) NO es `key` (ver `textOnly`).
export function dbErrorVariants(key: DbErrorKey) {
  const { code } = DB_ERRORS[key];
  return [
    {
      label: `código ${code}`,
      error: { code, message: "mensaje reescrito sin querer" },
    },
  ];
}

/** El texto viejo sin su código: ya no decide. */
export function textOnly(key: DbErrorKey) {
  return DB_ERRORS[key].messages.map((message) => ({
    label: `solo el texto «${message}»`,
    error: { code: "P0001", message },
  }));
}

// Un error ajeno: ni código ni texto de ninguna clave de la tabla.
export const otherDbError = { code: "XX000", message: "boom" };

/** Un error de la base como llega por PostgREST: el texto y el código que le toca. */
export function withCode(message: string): { code?: string; message: string } {
  const hit = Object.values(DB_ERRORS).find((e) =>
    (e.messages as readonly string[]).includes(message),
  );
  return hit ? { code: hit.code, message } : { message };
}
