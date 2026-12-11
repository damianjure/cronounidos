import Link from "next/link";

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
    // Same segmented control as the coverage tabs: no new style.
    <nav className="coverage-tabs" aria-label="Vista de reuniones">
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
 * «Cobertura del mes» under the switch: Puestos and Personas one touch away,
 * only the ones the role can open, keeping the month (DECISIONS 10/12/2026).
 */
export function MonthCoverage({
  month,
  showPuestos,
  showPersonas,
}: {
  month: string;
  showPuestos: boolean;
  showPersonas: boolean;
}) {
  const links: [string, string][] = [
    ...(showPuestos
      ? ([["Puestos", `/cobertura?month=${month}`]] as [string, string][])
      : []),
    ...(showPersonas
      ? ([["Personas", `/cobertura/personas?month=${month}`]] as [
          string,
          string,
        ][])
      : []),
  ];
  if (!links.length) return null;
  return (
    <nav aria-label="Cobertura del mes">
      <p className="muted">Cobertura del mes</p>
      <div className="coverage-tabs">
        {links.map(([label, href]) => (
          <Link key={label} href={href}>
            {label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
