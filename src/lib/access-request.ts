import "server-only";
import { isLinkToken } from "@/lib/invitations";

// The organization a pending account asks to join. Read on the server only:
// a value bound into the page would travel through the browser and could be
// altered there. Missing or malformed configuration returns null (fail closed).
export function accessRequestOrgSlug(): string | null {
  const slug = process.env.ACCESS_REQUEST_ORG_SLUG?.trim() ?? "";
  return /^[a-z0-9-]{2,60}$/.test(slug) ? slug : null;
}

/**
 * Whether saving the data also asks for access (owner decision 23/12/2026: one
 * step). Only an account without any membership asks: an invited, pending or
 * suspended one already has a row. Someone who came by a team link goes on to
 * that link instead.
 */
export function savingAsksAccess(
  access: { state: string; membership?: string },
  linkToken: string | null | undefined,
): boolean {
  return (
    access.state === "pending" &&
    access.membership === "none" &&
    !isLinkToken(linkToken) &&
    accessRequestOrgSlug() !== null
  );
}
