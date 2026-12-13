import type { ReactNode } from "react";
import { Inbox } from "lucide-react";

// One shape for "nothing here": first use and "no results" differ only in copy.
// Centered, with an icon in a soft circle and, when there is one, the next step.
export function EmptyState({
  title,
  hint,
  action,
  icon,
  framed = false,
  className,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: ReactNode;
  /** Draw its own panel; leave off when it sits inside one. */
  framed?: boolean;
  className?: string;
}) {
  return (
    <section
      className={[framed && "panel", "empty empty-state", className]
        .filter(Boolean)
        .join(" ")}
    >
      <span className="empty-icon" aria-hidden="true">
        {icon ?? <Inbox size={26} />}
      </span>
      <h2>{title}</h2>
      {hint && <p className="muted">{hint}</p>}
      {action}
    </section>
  );
}
