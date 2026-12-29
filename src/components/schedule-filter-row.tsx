"use client";
import { useRef, useState, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { Search } from "lucide-react";

/**
 * Filter row of «Reuniones»: the search box and «Filtros» stay folded behind
 * one icon button at the end of the row, so the first meeting is not pushed
 * down. While a search or a filter is applied they stay open: a narrowed list
 * never hides why.
 */
export function ScheduleFilterRow({
  search,
  active,
  children,
}: {
  /** The search and filter form; `null` when there is nothing to search. */
  search: ReactNode;
  /** A search or a status filter is applied. */
  active: boolean;
  /** The pills and the calendar link of the row. */
  children: [ReactNode, ReactNode];
}) {
  const [toggled, setToggled] = useState(false);
  const panel = useRef<HTMLDivElement>(null);
  const open = Boolean(search) && (active || toggled);
  const press = () => {
    flushSync(() => setToggled(active || !toggled));
    // Inside the tap, so phones bring up the keyboard.
    panel.current?.querySelector<HTMLInputElement>('input[name="q"]')?.focus();
  };
  const [views, calendar] = children;
  return (
    <>
      <div className="schedule-views">
        {views}
        {search && (
          <button
            type="button"
            className="schedule-search-toggle"
            aria-label="Buscar reunión"
            aria-expanded={open}
            aria-controls="schedule-search"
            onClick={press}
          >
            <Search size={20} aria-hidden="true" />
            <span className="schedule-search-word">Buscar</span>
          </button>
        )}
        {calendar}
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
