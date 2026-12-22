import Link from "next/link";
import { TapList, TapRow } from "@/components/tap-row";

/**
 * «Reuniones» has two views of the same meetings (DECISIONS 10/12/2026):
 * Calendario to pick a day, Lista to see what is missing. Each view is still
 * its own route, so old links keep working.
 */
export function MeetingViews({
  current,
  month,
}: {
  current: "calendario" | "lista";
  /** The month the calendar shows, kept when switching back to it. */
  month?: string;
}) {
  const views: ["calendario" | "lista", string, string][] = [
    [
      "calendario",
      "Calendario",
      month ? `/calendario?month=${month}` : "/calendario",
    ],
    ["lista", "Lista", month ? `/cronograma?month=${month}` : "/cronograma"],
  ];
  return (
    // Two views of the same meetings.
    <nav className="view-tabs" aria-label="Vista de reuniones">
      {views.map(([key, label, href]) => (
        <Link
          key={key}
          href={href}
          aria-current={current === key ? "page" : undefined}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}

/**
 * «Cobertura del mes» under the switch: one link to the coverage screen, only
 * for the roles that can view it, keeping the month (DECISIONS 21/12/2026).
 */
export function MonthCoverage({
  month,
  show,
}: {
  month: string;
  show: boolean;
}) {
  if (!show) return null;
  return (
    <nav aria-label="Cobertura del mes">
      <p className="muted">Cobertura del mes</p>
      <TapList>
        <TapRow href={`/cobertura?month=${month}`} title="Cobertura" />
      </TapList>
    </nav>
  );
}
