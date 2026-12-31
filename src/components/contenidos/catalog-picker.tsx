"use client";
import { useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { mine } from "@/components/ui/use-back-dismiss";
import { useWide } from "@/components/meeting/meeting-desk";
import { appPath } from "@/lib/app-path";

type Option = { name: string; label: string; href: string; panel: ReactNode };

/**
 * «Contenidos» in one selector (15/12/2026): «Por reunión» and the four catalog
 * types. Everything arrived with the page, so choosing only changes the address
 * and Back returns to the previous one. A panel is drawn the first time it is
 * chosen and then stays, hidden, so what was typed survives.
 */
export function CatalogPicker({
  initial,
  fallbackType,
  options,
}: {
  initial: string;
  /** The type shown when the address asks for the catalog without one. */
  fallbackType: string;
  options: Option[];
}) {
  const params = useSearchParams();
  const wide = useWide();
  const view = params?.get("vista");
  const type = params?.get("tipo");
  const known = (name?: string | null) =>
    options.some((option) => option.name === name) ? name! : null;
  const active =
    view === "reunion"
      ? "reunion"
      : (known(type) ?? (view === "catalogo" ? fallbackType : initial));
  const [seen, setSeen] = useState([active]);
  if (!seen.includes(active)) setSeen([...seen, active]);
  const [first, ...types] = options;
  const show = (name: string) => {
    const next = options.find((o) => o.name === name);
    if (next) window.history.pushState(mine(), "", appPath(next.href));
  };
  return (
    <div className="catalog-view">
      {wide ? (
        // A computer has room to show every view at once.
        <nav className="filter-pills" aria-label="Qué contenidos ver">
          {options.map((option) => (
            <a
              key={option.name}
              href={appPath(option.href)}
              aria-current={option.name === active ? "page" : undefined}
              onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                event.preventDefault();
                show(option.name);
              }}
            >
              {option.label}
            </a>
          ))}
        </nav>
      ) : (
        <select
          className="catalog-picker"
          aria-label="Qué contenidos ver"
          value={active}
          onChange={(event) => show(event.target.value)}
        >
          <option value={first.name}>{first.label}</option>
          <optgroup label="Catálogo">
            {types.map((option) => (
              <option key={option.name} value={option.name}>
                {option.label}
              </option>
            ))}
          </optgroup>
        </select>
      )}
      {options.map(
        (option) =>
          (seen.includes(option.name) || option.name === active) && (
            <div
              key={option.name}
              className="catalog-panel"
              data-panel={option.name}
              hidden={option.name !== active}
            >
              {option.panel}
            </div>
          ),
      )}
    </div>
  );
}
