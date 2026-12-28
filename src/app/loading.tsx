import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton label="Cargando la página" panels={[3, 3]} />;
}
