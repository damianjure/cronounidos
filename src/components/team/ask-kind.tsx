"use client";

import { useEffect, useRef } from "react";

/**
 * «¿Qué querés preguntar?»: two options of one card. The stylesheet shows only
 * the panel of the chosen one, so it also works before the script runs. A link
 * to `#pedir-dias` opens its option, wherever it comes from.
 */
export function AskKind({
  month,
  labelledBy,
}: {
  month: boolean;
  labelledBy: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const open = () => {
      if (window.location.hash !== "#pedir-dias") return;
      const option =
        ref.current?.querySelector<HTMLInputElement>('[value="mes"]');
      if (!option) return;
      option.checked = true;
      const fold = option.closest("details");
      if (fold) fold.open = true;
      document.getElementById("pedir-dias")?.scrollIntoView();
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
  }, []);
  return (
    <div
      ref={ref}
      className="segmented ask-kind"
      role="radiogroup"
      aria-labelledby={labelledBy}
    >
      <label>
        <input
          type="radio"
          name="ask-kind"
          value="dias"
          defaultChecked={!month}
        />
        <span>Días puntuales</span>
      </label>
      <label>
        <input
          type="radio"
          name="ask-kind"
          value="mes"
          defaultChecked={month}
        />
        <span>Un mes entero</span>
      </label>
    </div>
  );
}
