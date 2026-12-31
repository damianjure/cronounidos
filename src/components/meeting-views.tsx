import Link from "next/link";
import { Plus } from "lucide-react";
import { LinkTabs } from "@/components/ui/link-tabs";

/**
 * «Reuniones» has three views of the same meetings, switched the same way in
 * all of them (owner, 30/12/2026): Lista to see what is missing, Calendario to
 * pick a day and Cobertura for the whole month. Each is still its own route,
 * so old links keep working. It goes inside the page's heading.
 */
export function MeetingViews({
  current,
  month,
  coverage,
}: {
  current: "lista" | "calendario" | "cobertura";
  /** The month in view, kept when switching. */
  month?: string;
  /** Only for the roles that can view it (`can_view_coverage`). */
  coverage: boolean;
}) {
  const query = month ? `?month=${month}` : "";
  return (
    <LinkTabs
      label="Vista de reuniones"
      className="view-tabs"
      current={current}
      tabs={[
        { key: "lista", label: "Lista", href: `/cronograma${query}` },
        {
          key: "calendario",
          label: "Calendario",
          href: `/calendario${query}`,
        },
        ...(coverage
          ? [
              {
                key: "cobertura",
                label: "Cobertura",
                href: `/cobertura${query}`,
              },
            ]
          : []),
      ]}
    />
  );
}

/**
 * The way a Responsable creates their team's meeting, on both views (owner,
 * 23/12/2026). Whoever plans creates any meeting instead, so never both.
 */
export function TeamMeetingLink() {
  return (
    <Link className="button button-primary" href="/cronograma/nueva">
      <Plus size={18} aria-hidden="true" />
      <span className="action-word">Reunión de equipo</span>
    </Link>
  );
}
