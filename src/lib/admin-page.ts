import { notFound } from "next/navigation";
import { requireAccess } from "@/lib/auth";
import { permissionRpc } from "@/lib/permission-rpc";

/**
 * ADM-7: the check every Administración page starts with. Returns the approved
 * access, or null when the person is not approved yet (the page renders nothing);
 * a failed permission read throws, and a person without «administer» gets the
 * shared 404.
 */
export async function requireAdminPage() {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const { data, error } = await permissionRpc(access.client, "has_permission", {
    p_org: access.orgId,
    p_permission: "administer",
    p_team: null,
  });
  if (error) throw new Error("No se pudieron verificar los permisos.");
  if (!data) notFound();
  return access;
}
