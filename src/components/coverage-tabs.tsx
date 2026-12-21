import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { LinkTabs } from "@/components/ui/link-tabs";

export type CoverageTab = "calendario" | "puestos" | "personas";

// «Cobertura» is one screen with up to three tabs. Each tab is still its own
// route so old links keep working; the tabs a role cannot see are not drawn.
export function CoverageTabs({
  current,
  month,
  showPuestos = true,
  showPersonas,
}: {
  current: CoverageTab;
  month: string;
  showPuestos?: boolean;
  showPersonas: boolean;
}) {
  const tabs = [
    {
      key: "calendario",
      label: "Calendario",
      href: `/calendario?month=${month}`,
    },
  ];
  if (showPuestos) {
    tabs.push({
      key: "puestos",
      label: "Puestos",
      href: `/cobertura?month=${month}`,
    });
  }
  if (showPersonas) {
    tabs.push({
      key: "personas",
      label: "Personas",
      href: `/cobertura/personas?month=${month}`,
    });
  }
  return (
    <LinkTabs
      label="Vistas de cobertura"
      className="coverage-tabs"
      current={current}
      tabs={tabs}
    />
  );
}

// The month is written once, between the arrows.
export function CoverageMonthNav({
  base,
  label,
  previous,
  next,
  extra = "",
}: {
  base: string;
  label: string;
  previous: string;
  next: string;
  extra?: string;
}) {
  return (
    <nav className="coverage-month-nav" aria-label="Mes de cobertura">
      <Link
        className="button button-outline"
        href={`${base}?month=${previous}${extra}`}
        aria-label="Mes anterior"
      >
        <ChevronLeft size={20} aria-hidden="true" />
      </Link>
      <h2 className="coverage-month">{label}</h2>
      <Link
        className="button button-outline"
        href={`${base}?month=${next}${extra}`}
        aria-label="Mes siguiente"
      >
        <ChevronRight size={20} aria-hidden="true" />
      </Link>
    </nav>
  );
}
