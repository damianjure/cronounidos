import { notFound } from "next/navigation";
import { PracticeMode } from "@/components/practice/practice-mode";
import { requireAccess } from "@/lib/auth";
import { argentinaDate } from "@/lib/schedule-list";
import { permissionRpc } from "@/lib/permission-rpc";

export const metadata = { title: "Modo práctica" };

export default async function Practice() {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  // For whoever can build meetings, like «Crear».
  const permission = await permissionRpc(access.client, "can_edit_meetings", {
    p_org: access.orgId,
  });
  if (permission.error)
    throw new Error("No se pudo consultar tus permisos. Probá de nuevo.");
  if (!permission.data) notFound();
  return <PracticeMode today={argentinaDate(new Date())} />;
}
