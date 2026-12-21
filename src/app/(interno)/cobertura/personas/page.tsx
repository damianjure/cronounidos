import { redirect } from "next/navigation";
import { z } from "zod";

// Never shown (it always redirects), but every route keeps its own title.
export const metadata = { title: "Cobertura · Personas" };

// Retired view: «Personas» moved into the meeting's own Personas screen and the
// month list into «Cobertura». Old bookmarks keep working (never a 404).
export default async function RetiredPeople({
  searchParams,
}: {
  searchParams: Promise<{ month?: string; reunion?: string }>;
}) {
  const { month, reunion } = await searchParams;
  const meeting = z.uuid().safeParse(reunion);
  if (meeting.success)
    redirect(`/cronograma/${meeting.data}/personas?volver=puestos`);
  const validMonth = /^\d{4}-(0[1-9]|1[0-2])$/.test(month ?? "");
  redirect(validMonth ? `/cobertura?month=${month}` : "/cobertura");
}
