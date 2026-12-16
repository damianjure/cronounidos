import { Consultation } from "./consultation";
export const metadata = { title: "Vista del cronograma" };

export default async function ConsultationPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tarea?: string; volver?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  return <Consultation id={id} query={query} />;
}
