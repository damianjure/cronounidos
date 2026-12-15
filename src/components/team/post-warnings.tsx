"use client";

import { useEffect, useRef, useState } from "react";
import {
  askSelection,
  postWarnings,
  type AskSource,
  type DayPosts,
} from "@/lib/availability/post-warnings";

/** Above the send button: what the chosen dates and functions would find. */
export function PostWarnings({
  days,
  source,
}: {
  days: DayPosts;
  source: AskSource;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<string[]>([]);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const update = () => {
      const { dates, roles } = askSelection(new FormData(form), source);
      setLines(postWarnings(days, dates, roles));
    };
    update();
    form.addEventListener("change", update);
    form.addEventListener("input", update);
    return () => {
      form.removeEventListener("change", update);
      form.removeEventListener("input", update);
    };
  }, [days, source]);
  return (
    <div ref={ref} role="status">
      {lines.map((line) => (
        <p key={line} className="notice">
          {line}
        </p>
      ))}
    </div>
  );
}
