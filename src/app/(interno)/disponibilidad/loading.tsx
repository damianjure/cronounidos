import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton label="Cargando disponibilidad" panels={[3, 3]} />;
}
