import { ChipPill, StatusPill, issuePill } from "@/components/status-pill";
import { TeamDot } from "@/components/team-dot";
import { TapList, TapRow } from "@/components/tap-row";
import type { Chip } from "@/lib/status-chip";

/** Every «Para vos» item as a whole-row link: icon by kind, state chip, arrow. */
export function ForYouRows({
  entries,
}: {
  entries: {
    tag: string;
    label: string;
    action?: string;
    description: string;
    href: string;
    chip?: Chip;
    critical?: boolean;
  }[];
}) {
  return (
    <TapList>
      {entries.map((entry, index) => {
        const priority =
          entry.critical ||
          entry.tag === "Crítico" ||
          entry.tag === "Requerido";
        const pill = entry.critical ? "Crítico" : entry.tag;
        return (
          <TapRow
            key={`${entry.href}|${index}`}
            href={entry.href}
            // Option 1: a colored dot says how urgent it is; the kind is the detail.
            lead={
              // A person's post says its team, so it shows the team's mark.
              entry.tag.includes(" · ") ? (
                <TeamDot team={entry.tag.split(" · ")[0]} />
              ) : (
                <span
                  className="todo-dot"
                  data-tone={entry.chip?.tone ?? (priority ? "bad" : "neutral")}
                  aria-hidden="true"
                />
              )
            }
            title={entry.label}
            action={entry.action}
            // The state pill already says «Requerido»/«Crítico»: don't repeat it.
            detail={priority && !entry.critical ? undefined : entry.tag}
            trail={
              entry.chip ? (
                <ChipPill chip={entry.chip} />
              ) : priority ? (
                <StatusPill {...issuePill(pill)}>{pill}</StatusPill>
              ) : null
            }
          />
        );
      })}
    </TapList>
  );
}
