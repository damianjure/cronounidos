"use client";
import { ChevronRight } from "lucide-react";
import { TapList } from "@/components/tap-row";

const OPTIONS = [
  {
    target: "sheet-nueva-nota",
    title: "Una nota",
    detail: "Quiero que lo sepan",
  },
  {
    target: "sheet-nuevo-pedido",
    title: "Un pedido",
    detail: "Necesito una respuesta",
  },
];

/** The two rows of «+ Nuevo»: each closes this sheet and opens its form. */
export function NuevoChoice() {
  const open = (target: string, from: HTMLElement) => {
    from.closest("dialog")?.close();
    (document.getElementById(target) as HTMLDialogElement | null)?.showModal();
  };
  return (
    <TapList>
      {OPTIONS.map((o) => (
        <li key={o.target} className="tap-row">
          <button
            type="button"
            data-open={o.target}
            onClick={(e) => open(o.target, e.currentTarget)}
          >
            <span className="tap-row-text">
              <strong>{o.title}</strong>
              <small>{o.detail}</small>
            </span>
            <ChevronRight
              size={18}
              aria-hidden="true"
              className="tap-row-arrow"
            />
          </button>
        </li>
      ))}
    </TapList>
  );
}
