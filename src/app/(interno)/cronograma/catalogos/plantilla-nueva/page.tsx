import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { TemplateForm } from "@/components/catalog/template-form";
import {
  EditorPermissionDeniedError,
  loadCatalog,
  managesTemplates,
} from "@/lib/editor/server";
import { editorContext } from "@/lib/editor/server";

export const metadata = { title: "Nueva plantilla" };

export default async function NewTemplate() {
  let a: Awaited<ReturnType<typeof editorContext>>;
  try {
    a = await editorContext();
  } catch (error) {
    if (error instanceof EditorPermissionDeniedError) notFound();
    throw error;
  }
  if (!(await managesTemplates())) notFound();
  const [catalog, teams] = await Promise.all([
    loadCatalog(),
    a.client
      .from("teams")
      .select("id,name")
      .eq("org_id", a.orgId)
      .eq("active", true)
      .order("name"),
  ]);
  if (teams.error) throw new Error("No se pudieron consultar los equipos.");
  const positions = (teams.data ?? []).flatMap((team) =>
    catalog.roles
      .filter((role) => role.teamId === team.id)
      .map((role) => ({
        teamId: team.id as string,
        roleId: role.id,
        label: `${team.name} · ${role.name}`,
      })),
  );
  return (
    <>
      <Link className="back-link" href="/cronograma/catalogos">
        <ChevronLeft size={18} aria-hidden="true" />
        Ajustes de reuniones
      </Link>
      <div className="page-heading">
        <h1>Nueva plantilla</h1>
      </div>
      <TemplateForm positions={positions} />
    </>
  );
}
