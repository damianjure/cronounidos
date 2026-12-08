import { LoadingRegion } from "@/components/loading-region";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

// One panel of list rows. Same markup as the real `.panel > .member-list`, so
// padding, borders and row spacing are the real ones, not a copy of them.
function SkeletonPanel({
  rows = 3,
  withFilters = false,
}: {
  /** Rows in the list. */
  rows?: number;
  /** Shows a filter/period bar before the list. */
  withFilters?: boolean;
}) {
  return (
    <section className="panel" aria-hidden="true">
      {withFilters && (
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
  );
}

/** Rows of a `TapList` (date tile + two lines), for screens whose real rows
 * are dates: same `.tap-list > .tap-row` markup as the content. */
export function SkeletonTapList({ rows = 3 }: { rows?: number }) {
  return (
    <ul className="tap-list" aria-hidden="true">
      {Array.from({ length: rows }, (_, row) => (
        <li key={row} className="tap-row">
          <span className="skeleton-row">
            <Skeleton className="skeleton-date" />
            <span className="tap-row-text">
              <SkeletonText width={row % 2 ? "55%" : "70%"} />
              <SkeletonText width="40%" className="skeleton-meta" />
            </span>
          </span>
        </li>
      ))}
    </ul>
  );
}

type PageSkeletonProps = {
  /** Accessible label announced once while the page loads. */
  label?: string;
  /** Shows a button placeholder next to the heading (e.g. "Nueva reunión"). */
  withAction?: boolean;
  /** Shows a filter/period bar inside the first panel. */
  withFilters?: boolean;
  /** Rows per panel; one panel per entry. Ignored when `children` is given. */
  panels?: number[];
  /** Custom body for screens that are not a list of panels. */
  children?: React.ReactNode;
  /** Extra class on the region, for a screen with its own spacing. */
  className?: string;
};

// Mirrors the real page structure (.page-heading + body) so the layout keeps
// the same size when the content replaces it. For a screen with its own shape,
// pass `children` built from Skeleton / SkeletonText / SkeletonPanel: the
// heading, the announcement and the watchdog stay shared.
export function PageSkeleton({
  label = "Cargando contenido",
  withAction = false,
  withFilters = false,
  panels = [4],
  children,
  className,
}: PageSkeletonProps) {
  return (
    <LoadingRegion label={label} className={className}>
      <div className="page-heading" aria-hidden="true">
        <div style={{ flex: "1 1 auto", width: "100%" }}>
          <SkeletonText className="skeleton-title" width="min(260px, 70%)" />
          <SkeletonText className="skeleton-lead" width="min(420px, 90%)" />
        </div>
        {withAction && <Skeleton className="skeleton-button" />}
      </div>
      {children ??
        panels.map((rows, index) => (
          <SkeletonPanel
            key={index}
            rows={rows}
            withFilters={index === 0 && withFilters}
          />
        ))}
    </LoadingRegion>
  );
}
