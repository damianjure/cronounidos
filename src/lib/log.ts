// One-line JSON logging without PII. Values that look like emails or tokens
// and keys that usually carry personal data or secrets are never emitted.
type Level = "info" | "warn" | "error";
type Value = string | number | boolean | null | undefined;

const BLOCKED_KEYS =
  /^(email|mail|phone|telefono|password|token|authorization|cookie|secret|key|apikey|name_full|note|notes)$/i;
const SENSITIVE_VALUE = /@|bearer\s|eyJ[\w-]{10,}/i;

export function errorFields(error: unknown): { name: string } {
  return { name: error instanceof Error ? error.name : "unknown" };
}

export function logEvent(
  level: Level,
  event: string,
  fields: Record<string, Value> = {},
) {
  const safe: Record<string, Value> = {};
  for (const [key, value] of Object.entries(fields)) {
    if (BLOCKED_KEYS.test(key)) continue;
    safe[key] =
      typeof value === "string" && SENSITIVE_VALUE.test(value)
        ? "[redacted]"
        : value;
  }
  console[level](JSON.stringify({ level, event, ...safe }));
}
