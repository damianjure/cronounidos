import { EllipsisVertical } from "lucide-react";
import type { ReactNode } from "react";

// Disclosure menu for secondary actions. Plain <details> keeps it usable
// before hydration and lets any child (link or form) live inside it.
export function OverflowMenu({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <details className="overflow-menu" data-menu>
      <summary aria-label={label}>
        <EllipsisVertical aria-hidden="true" size={20} />
      </summary>
      <div className="overflow-menu-panel">{children}</div>
    </details>
  );
}
