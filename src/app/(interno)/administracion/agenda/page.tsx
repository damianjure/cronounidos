import { AdminTabs } from "@/components/admin/admin-tabs";
import { AgendaTemplateForm } from "@/components/admin/agenda-template-form";
import { requireAdminPage } from "@/lib/admin-page";
import { readAgendaTemplate } from "@/lib/editor/agenda-template";
import { templateChoice } from "@/lib/editor/public-agenda";
import { PREDEFINED_BLOCKS } from "@/lib/program/parts";

export const metadata = { title: "Agenda pública" };

export default async function AgendaPublica() {
  const access = await requireAdminPage();
  if (!access) return null;
  const [read, types] = await Promise.all([
    readAgendaTemplate(access.client, access.orgId),
    access.client
      .from("block_types")
      .select("name")
      .eq("org_id", access.orgId)
      .order("name")
      .limit(200),
  ]);
  const internal = new Set<string>(
    PREDEFINED_BLOCKS.filter((b) => b.visibility === "internal").map(
      (b) => b.name,
    ),
  );
  const names = [
    ...(types.data ?? []).map((t) => String(t.name)),
    ...PREDEFINED_BLOCKS.map((b) => b.name),
  ];
  return (
    <>
      <div className="page-heading" data-narrow>
        <div>
          <h1>Agenda pública</h1>
        </div>
      </div>
      <AdminTabs current="agenda" />
      {read.ok ? (
        <AgendaTemplateForm
          orgId={access.orgId}
          saved={read.template !== null}
          initial={templateChoice(
            read.template,
            names.map((name) => ({ name, show: !internal.has(name) })),
          )}
        />
      ) : (
        <p className="notice" role="alert">
          No pudimos cargar la plantilla de la agenda.
        </p>
      )}
    </>
  );
}
