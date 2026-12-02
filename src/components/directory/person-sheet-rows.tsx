"use client";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";

export type SheetRow = {
  id: string;
  /** What the row says. */
  label: string;
  /** Title of the sheet the row opens. */
  title: string;
  danger?: boolean;
  content: ReactNode;
};

/**
 * Rows that each open a sheet with their own form, in place of one accordion
 * per action (DESIGN.md «Estándar de pantalla › Estructura»): the card stays a
 * short list and the form gets the whole screen.
 */
export function PersonSheetRows({ rows }: { rows: SheetRow[] }) {
  const sheet = useDetailStack<string>();
  const open = rows.find((row) => row.id === sheet.current);
  return (
    <>
      <ul className="directory-list tap-list">
        {rows.map((row) => (
          <li className="tap-row" key={row.id}>
            <button
              type="button"
              className={row.danger ? "tap-row-danger" : undefined}
              onClick={() => sheet.openRoot(row.id)}
            >
              <span className="tap-row-text">
                <strong>{row.label}</strong>
              </span>
              <ChevronRight
                size={18}
                aria-hidden="true"
                className="tap-row-arrow"
              />
            </button>
          </li>
        ))}
      </ul>
      {open && (
        <DetailSheet title={open.title} onClose={() => sheet.close()}>
          {open.content}
        </DetailSheet>
      )}
    </>
  );
}
