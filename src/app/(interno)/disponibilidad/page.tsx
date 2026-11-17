import { redirect } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import {
  AvailabilityView,
  type AvailabilityQuery,
} from "@/components/respuestas/availability-view";

export const metadata = { title: "Disponibilidad" };

// Your own availability lives in «Respuestas»; links from notices, emails and
// WhatsApp keep working by landing there. Managing another person's days
// (?persona=) stays on this route.
export default async function Availability({
  searchParams,
}: {
  searchParams: Promise<AvailabilityQuery>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  const own = await access.client
    .from("profiles")
    .select("person_id")
    .eq("user_id", access.user.id)
    .maybeSingle();
  if (
    !z.uuid().safeParse(query.persona).success ||
    query.persona === own.data?.person_id
  ) {
    const forwarded = new URLSearchParams({ tab: "disponibilidad" });
    for (const key of ["ok", "error", "t"] as const)
      if (query[key]) forwarded.set(key, query[key]);
    redirect(`/respuestas?${forwarded}`);
  }
  return <AvailabilityView access={access} query={query} />;
}
