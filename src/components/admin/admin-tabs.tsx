import Link from "next/link";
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
    <nav className="admin-tabs" aria-label="Secciones de administración">
      <ScrollCurrentIntoView />
      {sections.map((s) => (
        <Link
          key={s.key}
          href={s.href}
          aria-current={s.key === current ? "page" : undefined}
        >
          {s.label}
        </Link>
      ))}
    </nav>
  );
}
