import "server-only";
import { menuRoles, type MenuRole, type NavContext } from "./nav";

/** The tour of the guide each role starts on (the guide's own #names). */
const tours: Record<MenuRole, string> = {
  admin: "admin",
  coordinator: "coordinacion",
  teamLead: "responsable",
  programMember: "coordinacion",
  member: "integrante",
  pastor: "pastor",
  unassigned: "integrante",
  unknown: "integrante",
};

/**
 * «Cómo se usa Crono US» (owner, 27/12/2026): the visual guide, a page outside
 * the app, opened on the tour of the person's first role. The address is
 * configuration (`HELP_GUIDE_URL`): without a valid one there is no entry, so
 * nobody is sent to a guide that is not shared yet.
 */
export function helpGuideHref(context: NavContext | null): string | null {
  const address = process.env.HELP_GUIDE_URL?.trim() ?? "";
  if (!URL.canParse(address)) return null;
  const url = new URL(address);
  if (url.protocol !== "https:") return null;
  url.hash = tours[menuRoles(context)[0]];
  return url.href;
}
