import Link from "next/link";
import { ScrollCurrentIntoView } from "@/components/admin/scroll-current-into-view";

const sections = [
  { key: "accesos", label: "Accesos", href: "/administracion" },
  { key: "personas", label: "Personas", href: "/administracion/personas" },
  { key: "reportes", label: "Reportes", href: "/administracion/reportes" },
  { key: "historial", label: "Historial", href: "/administracion/historial" },
  {
    key: "diagnostico",
    label: "Diagnóstico",
    href: "/administracion/diagnostico",
  },
] as const;

export type AdminSection = (typeof sections)[number]["key"];

// The five screens of Administración, one tap apart. One row that scrolls on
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

const views = [
  { key: "solicitudes", label: "Solicitudes" },
  { key: "cuentas", label: "Cuentas" },
  { key: "invitar", label: "Invitar" },
] as const;

export type AdminView = (typeof views)[number]["key"];

// Phone only (CSS): Accesos is split by task, one tap apart. Links, not state:
// the choice survives a reload and the form actions' redirects keep it simple.
export function AdminViews({
  current,
  pending,
  accounts,
}: {
  current: AdminView;
  pending: number;
  accounts: number;
}) {
  const count = { solicitudes: pending, cuentas: accounts, invitar: null };
  return (
    <nav className="admin-views" aria-label="Tareas de accesos">
      {views.map((v) => (
        <Link
          key={v.key}
          href={`/administracion?vista=${v.key}`}
          aria-current={v.key === current ? "page" : undefined}
        >
          {v.label}
          {count[v.key] !== null && ` · ${count[v.key]}`}
        </Link>
      ))}
    </nav>
  );
}
