"use client";

import { Fragment, useEffect, useRef, useState, type Ref } from "react";
import {
  askSelection,
  postWarnings,
  type AskSource,
  type DayPosts,
} from "@/lib/availability/post-warnings";

/** One box, one line per fact; the box is there before it has anything to say. */
export function WarningLines({
  lines,
  ref,
}: {
  lines: string[];
  ref?: Ref<HTMLDivElement>;
}) {
  return (
    <div ref={ref} role="status">
      {lines.length > 0 && (
        <p className="notice">
          {lines.map((line, i) => (
            <Fragment key={line}>
              {i > 0 && <br />}
              {line}
            </Fragment>
          ))}
        </p>
      )}
    </div>
  );
}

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
  return <WarningLines ref={ref} lines={lines} />;
}
