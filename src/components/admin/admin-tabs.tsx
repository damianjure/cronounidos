import { LinkTabs } from "@/components/ui/link-tabs";
import { ScrollCurrentIntoView } from "@/components/admin/scroll-current-into-view";

const sections = [
  { key: "reportes", label: "Reportes", href: "/administracion/reportes" },
  { key: "historial", label: "Historial", href: "/administracion/historial" },
  {
    key: "diagnostico",
    label: "Diagnóstico",
    href: "/administracion/diagnostico",
  },
  { key: "iglesia", label: "Iglesia", href: "/administracion/iglesia" },
  { key: "agenda", label: "Agenda pública", href: "/administracion/agenda" },
] as const;

export type AdminSection = (typeof sections)[number]["key"];

// The screens of Administración, one tap apart. Two by two on
// phones, one row from there on.
export function AdminTabs({ current }: { current: AdminSection }) {
  return (
    <LinkTabs
      label="Secciones de administración"
      className="section-tabs section-tabs-compact section-tabs-grid"
      current={current}
      tabs={sections}
      accessory={<ScrollCurrentIntoView />}
    />
  );
}
