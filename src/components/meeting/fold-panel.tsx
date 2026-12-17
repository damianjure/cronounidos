import type { ReactNode } from "react";

export type FoldTone = "success" | "pending" | "alert" | "neutral";

/**
 * A closed row that says its state without opening («un pliegue cerrado nunca
 * esconde un problema»): green when settled, amber when something is left,
 * grey when it does not apply. It reuses the team-accordion row of Personas.
 */
export function FoldPanel({
  id,
  title,
  tone,
  state,
  open = false,
  row = false,
  children,
}: {
  id?: string;
  title: string;
  tone: FoldTone;
  state: string;
  open?: boolean;
  /** One row of a `.fold-list` card (title, muted state, chevron) instead of its own card. */
  row?: boolean;
  children: ReactNode;
}) {
  if (row)
    return (
      <details className="fold-row" id={id} open={open}>
        <summary>
          <strong>{title}</strong>
          <small>{state}</small>
        </summary>
        <div className="fold-body">{children}</div>
      </details>
    );
  return (
    <section className="panel" id={id}>
      <details className="team-accordion" open={open}>
        <summary>
          <h2>{title}</h2>
          <span className="pill" data-tone={tone}>
            <span aria-hidden="true">
              {tone === "success" ? "✓" : tone === "pending" ? "◷" : ""}
            </span>{" "}
            {state}
          </span>
        </summary>
        {children}
      </details>
    </section>
  );
}
