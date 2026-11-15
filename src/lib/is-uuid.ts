// Canonical 8-4-4-4-12 hex id. Stricter than a length-36 hex-and-dash check,
// which let «------------------------------------» through to the database.
const UUID_SHAPE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const isUuid = (value: string) => UUID_SHAPE.test(value);
