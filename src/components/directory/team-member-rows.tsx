"use client";
import Link from "next/link";
import { ChevronRight } from "lucide-react";
import type { ReactNode } from "react";
import { TeamAvatar } from "@/components/team-avatar";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { useDirtyForms } from "@/components/ui/use-dirty-forms";
import { useGuardedStack } from "@/components/ui/use-guarded-stack";

export type TeamMemberItem = {
  id: string;
  personId: string;
  name: string;
  initials: string;
  /** Functions in the team, joined; empty when the person has none. */
  functions: string;
  responsible: boolean;
  inactive: boolean;
  /** Function and removal forms; null when this person may not manage. */
  manage: ReactNode | null;
};

/**
 * An open team: «Responsables» apart from «Integrantes», each row opening the
 * member's sheet (function, remove) instead of a «Gestionar integrante»
 * dropdown. Whoever cannot manage gets a link to the person's file instead.
 */
export function TeamMemberRows({
  team,
  items,
}: {
  /** Its name: the color of the rows. */
  team: string;
  items: TeamMemberItem[];
}) {
  const forms = useDirtyForms();
  const sheet = useGuardedStack<string>(forms.unsaved);
  const open = items.find((i) => i.id === sheet.current);
  const group = (title: string, list: TeamMemberItem[]) =>
    list.length > 0 && (
      <section className="team-member-group">
        <h4 className="more-group-title">{title}</h4>
        <ul className="tap-list directory-list">
          {list.map((item) => {
            const body = (
              <>
                <TeamAvatar team={team} initials={item.initials} />
                <span className="tap-row-text">
                  <strong>{item.name}</strong>
                  <small>
                    {item.functions ? (
                      item.functions
                    ) : (
                      <span className="directory-flag">Sin función</span>
                    )}
                    {item.inactive && " · Persona inactiva"}
                  </small>
                </span>
                <ChevronRight
                  size={18}
                  aria-hidden="true"
                  className="tap-row-arrow"
                />
              </>
            );
            return (
              <li key={item.id} className="tap-row">
                {item.manage ? (
                  <button type="button" onClick={() => sheet.push(item.id)}>
                    {body}
                  </button>
                ) : (
                  <Link href={`/personas/${item.personId}`}>{body}</Link>
                )}
              </li>
            );
          })}
        </ul>
      </section>
    );
  return (
    <>
      {group(
        "Responsables",
        items.filter((i) => i.responsible),
      )}
      {group(
        "Integrantes",
        items.filter((i) => !i.responsible),
      )}
      {open?.manage && (
        <DetailSheet
          title={open.name}
          subtitle={open.functions || "Sin función"}
          onClose={() => void sheet.leave()}
          listeners={forms.listeners}
        >
          <p>
            <Link href={`/personas/${open.personId}`}>Ver la ficha</Link>
          </p>
          {open.manage}
        </DetailSheet>
      )}
      {sheet.dialog}
    </>
  );
}
