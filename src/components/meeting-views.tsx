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
    ["lista", "Lista", "/cronograma"],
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
