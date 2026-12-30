import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { backTo } from "@/lib/back-to";

/** «‹ destino» on the screens of one meeting. It replaces: back adds no step. */
export function MeetingBack({
  id,
  volver,
  date,
  parent,
}: {
  id: string;
  volver: string | undefined;
  date?: string | null;
  /** Main meeting of a parallel program: it is listed nowhere else. */
  parent?: { id: string; title: string | null };
}) {
  const back =
    parent && !volver
      ? { href: `/cronograma/${parent.id}`, label: parent.title ?? "Reunión" }
      : backTo(volver, date ?? undefined, id);
  return (
    <Link className="back-link" href={back.href} replace>
      <ChevronLeft size={18} aria-hidden="true" />
      {back.label}
    </Link>
  );
}
