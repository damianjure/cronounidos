import { PageSkeleton } from "@/components/page-skeleton";

export default function Loading() {
  return <PageSkeleton label="Cargando tu cuenta" panels={[3, 3, 2]} />;
}
