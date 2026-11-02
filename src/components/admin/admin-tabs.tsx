import Link from "next/link";

const sections = [
  { key: "accesos", label: "Accesos", href: "/administracion" },
  { key: "personas", label: "Personas", href: "/administracion/personas" },
  { key: "reportes", label: "Reportes", href: "/administracion/reportes" },
  {
    key: "diagnostico",
    label: "Diagnóstico",
    href: "/administracion/diagnostico",
  },
] as const;

export type AdminSection = (typeof sections)[number]["key"];

// The four screens of Administración, one tap apart.
export function AdminTabs({ current }: { current: AdminSection }) {
  return (
    <nav className="admin-tabs" aria-label="Secciones de administración">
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
