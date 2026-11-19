import { LoadingRegion } from "@/components/loading-region";
import { Skeleton, SkeletonText } from "@/components/ui/skeleton";

const BLOCK_ROWS = 5;

// Placeholder for the meeting editor only (header, action bar, block rows).
// It lives in the page's Suspense, not in a loading.tsx: a loading.tsx under
// cronograma/[id] would also cover live, close, teams and posts.
export function EditorSkeleton() {
  return (
    <LoadingRegion label="Cargando el editor de la reunión">
      <div className="editor-skeleton-header" aria-hidden="true">
        <SkeletonText className="skeleton-title" width="min(300px, 75%)" />
        <SkeletonText className="skeleton-lead" width="min(200px, 50%)" />
      </div>
      <div
        className="skeleton-toolbar editor-skeleton-actions"
        aria-hidden="true"
      >
        <Skeleton className="skeleton-button" />
        <Skeleton className="skeleton-button" />
      </div>
      <section className="panel" aria-hidden="true">
        <ul className="member-list">
          {Array.from({ length: BLOCK_ROWS }, (_, row) => (
            <li key={row} className="editor-skeleton-row">
              <SkeletonText width={row % 2 ? "55%" : "70%"} />
              <SkeletonText width="35%" className="skeleton-meta" />
            </li>
          ))}
        </ul>
      </section>
    </LoadingRegion>
  );
}
