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
] as const;

export type AdminSection = (typeof sections)[number]["key"];

// The screens of Administración, one tap apart. One row that scrolls on
// phones; the current pill is brought into view.
export function AdminTabs({ current }: { current: AdminSection }) {
  return (
    <LinkTabs
      label="Secciones de administración"
      className="section-tabs section-tabs-compact"
      current={current}
      tabs={sections}
      accessory={<ScrollCurrentIntoView />}
    />
  );
}
