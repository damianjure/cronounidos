/** Validate the actual URI and strip libpq environment overrides before writes. */
export function localPostgresEnvironment(value, environment = process.env) {
  let parsed;
  try {
    parsed = new URL(value);
    decodeURIComponent(parsed.username);
    decodeURIComponent(parsed.password);
  } catch {
    throw new Error(
      "URI PostgreSQL local inválida; no se muestra su contenido.",
    );
  }
  if (
    !["postgres:", "postgresql:"].includes(parsed.protocol) ||
    parsed.hostname !== "127.0.0.1" ||
    parsed.port !== "54322" ||
    parsed.pathname !== "/postgres" ||
    parsed.search ||
    parsed.hash ||
    !parsed.username
  ) {
    throw new Error(
      "Solo se admite PostgreSQL local 127.0.0.1:54322/postgres, sin parámetros.",
    );
  }
  // PGHOSTADDR/PGSERVICE/PGOPTIONS can alter libpq connection settings even
  // when a URL authority looks local. Credentials come only from the URI.
  return {
    ...Object.fromEntries(
      Object.entries(environment).filter(([key]) => !/^PG/i.test(key)),
    ),
    PGCONNECT_TIMEOUT: "5",
  };
}
