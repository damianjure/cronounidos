import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";
import { NavPending } from "@/components/ui/nav-pending";

// The month is written once. «Hoy» goes before both arrows, which stay still.
export function CoverageMonthNav({
  base,
  label,
  previous,
  next,
  extra = "",
  isCurrent = false,
}: {
  base: string;
  label: string;
  previous: string;
  next: string;
  extra?: string;
  /** Already on the current month: «Hoy» would lead nowhere. */
  isCurrent?: boolean;
}) {
  return (
    <nav className="coverage-month-nav" aria-label="Mes de cobertura">
      <h2 className="coverage-month">{label}</h2>
      {!isCurrent && (
        <Link
          className="button button-outline"
          href={base}
          aria-label="Hoy, mes actual"
        >
          Hoy
          <NavPending loading="Cargando el mes actual" />
        </Link>
      )}
      <Link
        className="button button-outline"
        href={`${base}?month=${previous}${extra}`}
        aria-label="Mes anterior"
      >
        <ChevronLeft size={20} aria-hidden="true" />
        <NavPending loading="Cargando el mes anterior" />
      </Link>
      <Link
        className="button button-outline"
        href={`${base}?month=${next}${extra}`}
        aria-label="Mes siguiente"
      >
        <ChevronRight size={20} aria-hidden="true" />
        <NavPending loading="Cargando el mes siguiente" />
      </Link>
    </nav>
  );
}
