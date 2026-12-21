import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { LinkTabs } from "@/components/ui/link-tabs";

export type CoverageTab = "calendario" | "cobertura";

// «Reuniones» offers two views: the calendar and «Cobertura». Each is its own
// route; the old «Puestos» and «Personas» tabs became this one screen.
export function CoverageTabs({
  current,
  month,
}: {
  current: CoverageTab;
  month: string;
}) {
  return (
    <LinkTabs
      label="Vistas de cobertura"
      className="coverage-tabs"
      current={current}
      tabs={[
        {
          key: "calendario",
          label: "Calendario",
          href: `/calendario?month=${month}`,
        },
        {
          key: "cobertura",
          label: "Cobertura",
          href: `/cobertura?month=${month}`,
        },
      ]}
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
