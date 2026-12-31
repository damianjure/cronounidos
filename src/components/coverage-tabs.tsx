import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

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
