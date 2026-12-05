"use client";
import type { ReactNode } from "react";
import { ChevronRight, Plus } from "lucide-react";
import { DetailSheet, useDetailStack } from "@/components/ui/detail-sheet";

export type SheetOption = {
  id: string;
  label: string;
  detail?: string;
  content: ReactNode;
};

const MENU = "menu";

/** One «Agregar» row: a sheet asks how, a second level holds that form. */
export function SheetMenu({
  label,
  options,
}: {
  label: string;
  options: SheetOption[];
}) {
  const sheet = useDetailStack<string>();
  const open = options.find((option) => option.id === sheet.current);
  const row = (text: string, detail: string | undefined, go: () => void) => (
    <button type="button" onClick={go}>
      <span className="tap-row-text">
        <strong>{text}</strong>
        {detail && <small>{detail}</small>}
      </span>
      <ChevronRight size={18} aria-hidden="true" className="tap-row-arrow" />
    </button>
  );
  return (
    <>
      <button
        type="button"
        className="button button-outline sheet-menu-trigger"
        onClick={() => sheet.openRoot(MENU)}
      >
        <Plus size={18} aria-hidden="true" />
        {label}
      </button>
      {sheet.current && (
        <DetailSheet
          title={open?.label ?? label}
          onBack={open ? sheet.back : undefined}
          onClose={() => sheet.close()}
        >
          {open ? (
            open.content
          ) : (
            <ul className="directory-list tap-list">
              {options.map((option) => (
                <li className="tap-row" key={option.id}>
                  {row(option.label, option.detail, () =>
                    sheet.push(option.id),
                  )}
                </li>
              ))}
            </ul>
          )}
        </DetailSheet>
      )}
    </>
  );
}
