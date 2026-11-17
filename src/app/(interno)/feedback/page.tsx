import { redirect } from "next/navigation";
import { requireAccess } from "@/lib/auth";

export const metadata = { title: "Feedback" };

// Feedback lives in «Respuestas»; links from notices and emails keep working
// by landing on its tab.
export default async function Feedback({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  const query = await searchParams;
  const forwarded = new URLSearchParams({ tab: "feedback" });
  for (const key of ["ok", "error"] as const)
    if (query[key]) forwarded.set(key, query[key]);
  redirect(`/respuestas?${forwarded}`);
}
