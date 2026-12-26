import Link from "next/link";
import { notFound } from "next/navigation";
import { ChevronLeft } from "lucide-react";
import { TemplateForm } from "@/components/catalog/template-form";
import { newMeetingHref } from "@/lib/new-meeting";
import {
  EditorPermissionDeniedError,
  loadCatalog,
  managesTemplates,
} from "@/lib/editor/server";
import { editorContext } from "@/lib/editor/server";
import { EXAMPLE_TEMPLATE, exampleQuantity } from "@/lib/editor/template-form";

export const metadata = { title: "Nueva plantilla" };

export default async function NewTemplate({
  searchParams,
}: {
  searchParams: Promise<{
    ejemplo?: string;
    back?: string;
    date?: string;
    volver?: string;
  }>;
}) {
  const { ejemplo, back, date, volver } = await searchParams;
  const example = ejemplo === "1";
  // Opened from «Nueva reunión»: saving or going back returns there.
  const returnTo = back === "nueva" ? { date, volver } : undefined;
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
      .select("id,name,area_key")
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
        quantity: example
          ? exampleQuantity(team.area_key as string | null, role.name)
          : 0,
      })),
  );
  return (
    <>
      <Link
        className="back-link"
        href={returnTo ? newMeetingHref(date, volver) : "/cronograma/catalogos"}
      >
        <ChevronLeft size={18} aria-hidden="true" />
        {returnTo ? "Nueva reunión" : "Ajustes de reuniones"}
      </Link>
      <div className="page-heading">
        <h1>Nueva plantilla</h1>
      </div>
      <TemplateForm
        name={example ? EXAMPLE_TEMPLATE.name : ""}
        activities={example ? EXAMPLE_TEMPLATE.activities : ""}
        positions={positions}
        returnTo={returnTo}
      />
    </>
  );
}
