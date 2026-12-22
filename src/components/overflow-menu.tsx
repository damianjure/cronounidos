import type { ReactNode } from "react";
import { MenuIcon } from "@/components/ui-icons";

// Disclosure menu for secondary actions. Plain <details> keeps it usable
// before hydration and lets any child (link or form) live inside it.
export function OverflowMenu({
  label = "Más acciones",
  children,
  bare = false,
  className,
  panelClassName,
}: {
  /** Rows of a list add which row: «Más acciones de …». */
  label?: string;
  children: ReactNode;
  /** No border (rows of a list); the size stays 44 × 44. */
  bare?: boolean;
  className?: string;
  panelClassName?: string;
}) {
  return (
    <details
      className={[
        "overflow-menu more-menu",
        bare && "overflow-menu-bare",
        className,
      ]
        .filter(Boolean)
        .join(" ")}
      data-menu
    >
      <summary aria-label={label}>
        <MenuIcon />
      </summary>
      <div
        className={["overflow-menu-panel", panelClassName]
          .filter(Boolean)
          .join(" ")}
      >
        {children}
      </div>
    </details>
  );
}
