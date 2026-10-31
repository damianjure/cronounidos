import { Skeleton, SkeletonText } from "@/components/ui/skeleton";
import { LoadingWatchdog } from "@/components/loading-watchdog";

type PageSkeletonProps = {
  /** Accessible label announced once while the page loads. */
  label?: string;
  /** Shows a toolbar placeholder next to the heading (e.g. "Nueva reunión"). */
  withAction?: boolean;
  /** Shows a filter/period bar inside the first panel. */
  withFilters?: boolean;
  /** Rows per panel; one panel per entry. */
  panels?: number[];
};

// Mirrors the real page structure (.page-heading + .panel + .member-list) so
// the layout keeps the same size when the content replaces it.
export function PageSkeleton({
  label = "Cargando contenido",
  withAction = false,
  withFilters = false,
  panels = [4],
}: PageSkeletonProps) {
  return (
    <div role="status" aria-live="polite" aria-busy="true" className="stack">
      <span className="sr-only">{label}</span>
      <div className="page-heading" aria-hidden="true">
        <div style={{ flex: "1 1 auto", width: "100%" }}>
          <SkeletonText className="skeleton-title" width="min(260px, 70%)" />
          <SkeletonText className="skeleton-lead" width="min(420px, 90%)" />
        </div>
        {withAction && <Skeleton className="skeleton-button" />}
      </div>
      {panels.map((rows, panelIndex) => (
        <section key={panelIndex} className="panel" aria-hidden="true">
          {panelIndex === 0 && withFilters && (
            <div className="skeleton-toolbar">
              <Skeleton className="skeleton-button" />
              <Skeleton className="skeleton-button" />
              <Skeleton className="skeleton-field" />
            </div>
          )}
          <SkeletonText className="skeleton-subtitle" width="180px" />
          <ul className="member-list">
            {Array.from({ length: rows }, (_, row) => (
              <li key={row}>
                <SkeletonText width={row % 2 ? "55%" : "70%"} />
                <SkeletonText width="40%" className="skeleton-meta" />
              </li>
            ))}
          </ul>
        </section>
      ))}
      <LoadingWatchdog />
    </div>
  );
}
