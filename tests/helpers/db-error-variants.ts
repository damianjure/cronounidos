import { DB_ERRORS, type DbErrorKey } from "@/lib/db-errors";

// Las formas en que la base puede decir `key`: con su código (migración
// aplicada) o con el texto de siempre (entorno sin la migración). La app tiene
// que decidir igual en las dos; si una decisión vuelve a mirar un solo texto,
// la variante por código falla.
export function dbErrorVariants(key: DbErrorKey) {
  const { code, messages } = DB_ERRORS[key];
  return [
    {
      label: `código ${code}`,
      error: { code, message: "mensaje reescrito sin querer" },
    },
    ...messages.map((message) => ({
      label: `texto «${message}»`,
      error: { code: "P0001", message },
    })),
  ];
}

// Un error ajeno: ni código ni texto de ninguna clave de la tabla.
export const otherDbError = { code: "XX000", message: "boom" };
