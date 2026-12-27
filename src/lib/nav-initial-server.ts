import "server-only";
import { accessContext } from "./auth";
import { helpGuideHref } from "./help-guide";
import { loadNavContext } from "./nav-context";
import { toInitialNav, type InitialNav, type ShellStart } from "./nav-initial";
import { permissionAsker } from "./permission-rpc";
import { supportWhatsappHref } from "./support-whatsapp";

/**
 * Reuses the request's cached access check (the internal layout asks the
 * same), then the same role queries the browser used to run after loading.
 * Any failure returns undefined and the browser loads the menu as before.
 */
async function loadInitialNav(): Promise<InitialNav | undefined> {
  try {
    const access = await accessContext();
    if (access.state !== "approved") return toInitialNav(access, null);
    const context = await loadNavContext(
      access.client,
      access.orgId,
      access.user.id,
      permissionAsker(access.client),
    );
    return toInitialNav(access, context);
  } catch {
    return undefined;
  }
}

/** What the shell needs to draw. The help links only travel to members. */
export async function loadShellStart(): Promise<ShellStart> {
  const initialNav = await loadInitialNav();
  const member = initialNav?.access === "approved";
  return {
    initialNav,
    supportHref: member ? supportWhatsappHref() : null,
    guideHref: member ? helpGuideHref(initialNav.context) : null,
  };
}
