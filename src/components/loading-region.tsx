import { LoadingWatchdog } from "@/components/loading-watchdog";
import { cn } from "@/lib/utils";

type LoadingRegionProps = {
  /** Announced once to screen readers while the content loads. */
  label?: string;
  className?: string;
  /** Hint after this many ms (default 8 s). */
  slowAfterMs?: number;
  /** Explicit retry after this many ms (default 20 s). */
  stalledAfterMs?: number;
  /** The placeholder shapes (Skeleton, SkeletonText, SkeletonPanel...). */
  children: React.ReactNode;
};

// The one wrapper every loading state shares. It:
//  - announces the label once (role=status) and marks the area busy;
//  - stays invisible for 150 ms, so fast navigations never flash a skeleton
//    (the space is reserved from the first frame, nothing jumps);
//  - starts the watchdog, so the skeleton never stays on screen forever.
export function LoadingRegion({
  label = "Cargando contenido",
  className,
  slowAfterMs,
  stalledAfterMs,
  children,
}: LoadingRegionProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      data-loading-region=""
      className={cn("loading-region stack", className)}
    >
      <span className="sr-only">{label}</span>
      <LoadingWatchdog
        slowAfterMs={slowAfterMs}
        stalledAfterMs={stalledAfterMs}
      />
      {children}
    </div>
  );
}
