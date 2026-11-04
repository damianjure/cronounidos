import "server-only";

// The organization a pending account asks to join. Read on the server only:
// a value bound into the page would travel through the browser and could be
// altered there. Missing or malformed configuration returns null (fail closed).
export function accessRequestOrgSlug(): string | null {
  const slug = process.env.ACCESS_REQUEST_ORG_SLUG?.trim() ?? "";
  return /^[a-z0-9-]{2,60}$/.test(slug) ? slug : null;
}
