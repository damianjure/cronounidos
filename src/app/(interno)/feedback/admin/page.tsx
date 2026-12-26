import Link from "next/link";
import { MessageSquare } from "lucide-react";
import { Button } from "@/components/ui/button";
import { dateLabel } from "@/lib/date-label";
import { notFound } from "next/navigation";
import { z } from "zod";
import { requireAccess } from "@/lib/auth";
import { AdminFeedbackResults } from "@/components/cierre/feedback";
import { hasAdminFeedbackAccess, loadAdminFeedback } from "./data";
export const metadata = { title: "Feedback del equipo" };

export default async function AdminFeedback({
  searchParams,
}: {
  searchParams: Promise<{ meeting?: string }>;
}) {
  const access = await requireAccess();
  if (access.state !== "approved") return null;
  if (!(await hasAdminFeedbackAccess(access))) notFound();
  const { meeting } = await searchParams;
  if (meeting && !z.uuid().safeParse(meeting).success) notFound();
  const result = await access.client
    .from("meetings")
    .select("id,title,date")
    .eq("org_id", access.orgId)
    .eq("status", "finished")
    .order("date", { ascending: false });
  if (result.error)
    throw new Error("No se pudieron consultar las reuniones cerradas.");
  const meetings = z
    .array(z.object({ id: z.uuid(), title: z.string(), date: z.string() }))
    .parse(result.data);
  const selected = meeting ?? meetings[0]?.id;
  const chosen = selected ? meetings.find((m) => m.id === selected) : undefined;
  if (selected && !chosen) notFound();
  const data = chosen ? await loadAdminFeedback(access, chosen.id) : null;
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Feedback del equipo</h1>
          <p className="muted">Respuestas identificadas.</p>
        </div>
        <Button asChild variant="outline">
          <Link href="/bandeja?tab=responder#feedback">
            <MessageSquare size={18} aria-hidden="true" />
            <span className="action-word">Mi feedback</span>
          </Link>
        </Button>
      </div>
      <nav className="filter-pills" aria-label="Reuniones con feedback">
        {meetings.map((m) => (
          <Link
            key={m.id}
            href={`/feedback/admin?meeting=${m.id}`}
            aria-current={m.id === selected ? "page" : undefined}
          >
            {dateLabel(m.date)} · {m.title}
          </Link>
        ))}
      </nav>
      {chosen && data ? (
        <>
          <h2>{chosen.title}</h2>
          <AdminFeedbackResults data={data} />
        </>
      ) : (
        <p className="notice">No hay reuniones cerradas.</p>
      )}
    </>
  );
}
