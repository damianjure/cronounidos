import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return (
    <PageSkeleton
      label="Cargando reuniones"
      withAction
      withFilters
      panels={[6]}
    />
  );
}
