import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton label="Cargando la reunión" panels={[3, 3]} />;
}
