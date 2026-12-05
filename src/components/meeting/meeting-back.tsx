import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { backTo } from "@/lib/back-to";

/** «‹ destino» on the screens of one meeting. It replaces: back adds no step. */
export function MeetingBack({
  id,
  volver,
  date,
}: {
  id: string;
  volver: string | undefined;
  date?: string | null;
}) {
  const back = backTo(volver, date ?? undefined, id);
  return (
    <Link className="back-link" href={back.href} replace>
      <ChevronLeft size={18} aria-hidden="true" />
      {back.label}
    </Link>
  );
}
