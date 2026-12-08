import { PageSkeleton, SkeletonTapList } from "@/components/page-skeleton";
import { Skeleton } from "@/components/ui/skeleton";

// Same shape as Inicio: the emphasis card first, then rows of dates.
export default function Loading() {
  return (
    <PageSkeleton label="Cargando inicio" className="skeleton-inicio">
      <Skeleton className="skeleton-card" />
      <SkeletonTapList rows={3} />
    </PageSkeleton>
  );
}
