"use client";
import { useId, useState, type ReactNode } from "react";
import { useMobileLayout } from "@/components/use-mobile-layout";
export function TeamPanels({
  initialTab = "members",
  management,
  members,
  roles,
}: {
  initialTab?: "members" | "roles";
  management: ReactNode;
  members: ReactNode;
  roles: ReactNode;
}) {
  const mobile = useMobileLayout();
  const [tab, setTab] = useState(initialTab);
  const id = useId();
  return (
    <div className="directory-team-content">
      {management}
      {mobile && (
        <div
          className="section-tabs"
          role="tablist"
          aria-label="Detalle del equipo"
        >
          {(
            [
              ["members", "Integrantes"],
              ["roles", "Funciones"],
            ] as const
          ).map(([key, label], index) => (
            <button
              type="button"
              role="tab"
              key={key}
              id={`${id}-${key}`}
              aria-controls={`${id}-${key}-panel`}
              aria-selected={tab === key}
              tabIndex={tab === key ? 0 : -1}
              onKeyDown={(e) => {
                if (
                  ["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)
                ) {
                  e.preventDefault();
                  const next =
                    e.key === "Home"
                      ? "members"
                      : e.key === "End"
                        ? "roles"
                        : index === 0
                          ? "roles"
                          : "members";
                  setTab(next);
                  document.getElementById(`${id}-${next}`)?.focus();
                }
              }}
              onClick={() => setTab(key)}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      <div
        role={mobile ? "tabpanel" : undefined}
        id={`${id}-members-panel`}
        aria-labelledby={mobile ? `${id}-members` : undefined}
        hidden={mobile && tab !== "members"}
      >
        {members}
      </div>
      <div
        role={mobile ? "tabpanel" : undefined}
        id={`${id}-roles-panel`}
        aria-labelledby={mobile ? `${id}-roles` : undefined}
        hidden={mobile && tab !== "roles"}
      >
        {roles}
      </div>
    </div>
  );
}
