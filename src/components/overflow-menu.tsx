import type { ReactNode } from "react";
import { MenuIcon } from "@/components/ui-icons";

// Disclosure menu for secondary actions. Plain <details> keeps it usable
// before hydration and lets any child (link or form) live inside it.
export function OverflowMenu({
  label,
  children,
  bare = false,
}: {
  label: string;
  children: ReactNode;
  /** No box around the icon (rows of a list); the touch target stays 44 px. */
  bare?: boolean;
}) {
  return (
    <details
      className={`overflow-menu${bare ? " overflow-menu-bare" : ""}`}
      data-menu
    >
      <summary aria-label={label}>
        <MenuIcon />
      </summary>
      <div className="overflow-menu-panel">{children}</div>
    </details>
  );
}
