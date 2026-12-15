import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton label="Cargando el repertorio" panels={[3]} />;
}
