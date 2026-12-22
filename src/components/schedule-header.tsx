"use client";
import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Search } from "lucide-react";

/**
 * Header of «Reuniones»: the search box and «Filtros» stay folded behind one
 * icon button, so the first meeting is not pushed down. While a search or a
 * filter is applied they stay open: a narrowed list never hides why.
 */
export function ScheduleHeader({
  search,
  active,
  children,
}: {
  /** The search and filter form; `null` when there is nothing to search. */
  search: ReactNode;
  /** A search or a status filter is applied. */
  active: boolean;
  /** The actions after the search button. */
  children?: ReactNode;
}) {
  const [toggled, setToggled] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const open = Boolean(search) && (active || toggled);
  const press = () => {
    flushSync(() => setToggled(active || !toggled));
    // Inside the tap, so phones bring up the keyboard.
    panel.current?.querySelector<HTMLInputElement>('input[name="q"]')?.focus();
  };
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Reuniones</h1>
        </div>
        <div className="editor-toolbar schedule-actions">
          {search && (
            <button
              type="button"
              className="button button-outline schedule-search-toggle"
              aria-label="Buscar reunión"
              aria-expanded={open}
              aria-controls="schedule-search"
              onClick={press}
            >
              <Search size={20} aria-hidden="true" />
            </button>
          )}
          {children}
        </div>
      </div>
      <div
        id="schedule-search"
        className="schedule-bar"
        ref={panel}
        hidden={!open}
      >
        {search}
      </div>
    </>
  );
}
