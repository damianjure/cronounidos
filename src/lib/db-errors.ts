// Códigos de error estables de la base. La app decide por `error.code`, no por
// el texto del mensaje: un texto se puede reescribir sin querer; un código no.
//
// Cada código es un SQLSTATE propio (clase `CU`, «Crono Unidos»: cinco
// caracteres, dígitos y mayúsculas) que la función de la base emite con
// `raise exception '<texto>' using errcode = '<código>'`. PostgREST lo
// devuelve en `error.code` y supabase-js lo expone igual.
//
// Mientras una migración no esté aplicada en un entorno, ese entorno sigue
// emitiendo solo el texto. Por eso `isDbError` acepta el código nuevo O el
// texto viejo (`legacyText`). Cuando la migración esté aplicada en todos lados
// se puede quitar `legacyText` de la entrada.
//
// Reservas de numeración (no mezclar): 0xx transversales · 1xx disponibilidad
// y dotación · 2xx en vivo · 3xx editor y revisión · 4xx música · 5xx personas
// y equipos. Los códigos estándar de Postgres (42501 sin permiso, 40001 choque
// de versión) se usan tal cual donde corresponde. Tabla vigente: este archivo.
export const DB_ERRORS = {
  /** La persona marcó que no está disponible ese día (triggers de asignación, participante y parte). */
  personUnavailable: { code: "CU101", legacyText: "Person unavailable" },
} as const;

export type DbErrorKey = keyof typeof DB_ERRORS;

/** Lo mínimo que se lee de un error de supabase-js / PostgREST. */
export type DbErrorLike = {
  code?: string | null;
  message?: string | null;
};

/** ¿Es este error el de `key`? Código nuevo, o texto viejo mientras la migración no esté. */
export function isDbError(
  error: DbErrorLike | null | undefined,
  key: DbErrorKey,
): boolean {
  if (!error) return false;
  const { code, legacyText } = DB_ERRORS[key];
  return error.code === code || (error.message ?? "").includes(legacyText);
}
