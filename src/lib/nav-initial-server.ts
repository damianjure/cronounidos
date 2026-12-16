import "server-only";
import { accessContext } from "./auth";
import { loadNavContext } from "./nav-context";
import { toInitialNav, type InitialNav } from "./nav-initial";
import { permissionAsker } from "./permission-rpc";

/**
 * Reuses the request's cached access check (the internal layout asks the
 * same), then the same role queries the browser used to run after loading.
 * Any failure returns undefined and the browser loads the menu as before.
 */
export async function loadInitialNav(): Promise<InitialNav | undefined> {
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
