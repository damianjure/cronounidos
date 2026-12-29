"use client";
import { TeamDot } from "@/components/team-dot";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { DetailSheet } from "@/components/ui/detail-sheet";
import { useDirtyForms } from "@/components/ui/use-dirty-forms";
import { useGuardedStack } from "@/components/ui/use-guarded-stack";

export type SheetRow = {
  id: string;
  /** What the row says. */
  label: string;
  /** Title of the sheet the row opens. */
  title: string;
  /** A second line under the label (the person's roles in the team). */
  detail?: string;
  /** A gray pill at the end of the row (the person's role in the team). */
  badge?: string;
  /** The team the row is about: its mark goes first. */
  team?: string;
  danger?: boolean;
  /** Without content the row only informs: no arrow, nothing to open. */
  content?: ReactNode;
};

/**
 * Rows that each open a sheet with their own form, in place of one accordion
 * per action (DESIGN.md «Estándar de pantalla › Estructura»): the card stays a
 * short list and the form gets the whole screen.
 */
export function PersonSheetRows({ rows }: { rows: SheetRow[] }) {
  const forms = useDirtyForms();
  const sheet = useGuardedStack<string>(forms.unsaved);
  const open = rows.find((row) => row.id === sheet.current && row.content);
  return (
    <>
      <ul className="directory-list tap-list">
        {rows.map((row) => {
          const text = (
            <>
              {row.team && <TeamDot team={row.team} mine />}
              <span className="tap-row-text">
                <strong>{row.label}</strong>
                {row.detail && <small>{row.detail}</small>}
              </span>
            </>
          );
          return (
            <li className="tap-row" key={row.id}>
              {row.content ? (
                <button
                  type="button"
                  className={row.danger ? "tap-row-danger" : undefined}
                  onClick={() => sheet.openRoot(row.id)}
                >
                  {text}
                  {row.badge && (
                    <span className="st" data-tone="neutral">
                      {row.badge}
                    </span>
                  )}
                  <ChevronRight
                    size={18}
                    aria-hidden="true"
                    className="tap-row-arrow"
                  />
                </button>
              ) : (
                <div className="tap-row-static">
                  {text}
                  {row.badge && (
                    <span className="st" data-tone="neutral">
                      {row.badge}
                    </span>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
      {open && (
        <DetailSheet
          title={open.title}
          onClose={() => void sheet.leave()}
          listeners={forms.listeners}
        >
          {open.content}
        </DetailSheet>
      )}
      {sheet.dialog}
    </>
  );
}
