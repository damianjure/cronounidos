import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton label="Cargando inicio" panels={[3, 3, 3]} />;
}
