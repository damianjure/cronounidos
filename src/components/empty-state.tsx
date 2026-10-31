import type { ReactNode } from "react";

// One shape for "nothing here": first use and "no results" differ only in copy.
export function EmptyState({
  title,
  hint,
  action,
  icon,
  framed = false,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
  icon?: ReactNode;
  /** Draw its own panel; leave off when it sits inside one. */
  framed?: boolean;
}) {
  return (
    <section className={framed ? "panel empty" : "empty"}>
      {icon}
      <h2>{title}</h2>
      {hint && <p className="muted">{hint}</p>}
      {action}
    </section>
  );
}
