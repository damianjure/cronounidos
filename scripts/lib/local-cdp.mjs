export function localCdpEndpoint(value) {
  if (!value) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error("Endpoint CDP local inválido.");
  }
  if (
    url.protocol !== "http:" ||
    url.hostname !== "127.0.0.1" ||
    !url.port ||
    url.username ||
    url.password ||
    url.search ||
    url.hash ||
    url.pathname !== "/"
  )
    throw new Error(
      "CDP solo admite un Chrome de prueba en 127.0.0.1 con puerto explícito, sin credenciales ni parámetros.",
    );
  return url.origin;
}
