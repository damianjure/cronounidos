"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  creationPreview,
  type DayMeeting,
} from "@/app/(interno)/cronograma/nueva/preview-actions";
import { Button } from "@/components/ui/button";
import { previewRows, type CreationPreview } from "@/lib/creation-preview";

const STATUS: Record<string, string> = {
  draft: "Borrador",
  published: "Publicada",
  finished: "Finalizada",
};

/** What the last step shows before creating: what will be made, and one button. */
export function CreationCheck({
  active,
  request,
  teams,
  pending,
  label,
}: {
  /** Only while its step is on screen. */
  active: boolean;
  request: Parameters<typeof creationPreview>[0];
  teams: { id: string; name: string }[];
  pending: boolean;
  /** The text of the create button. */
  label: string;
}) {
  const key = JSON.stringify(request);
  const [preview, setPreview] = useState<{
    key: string;
    value: CreationPreview | null;
  } | null>(null);
  useEffect(() => {
    if (!active || !request.date) return;
    let current = true;
    creationPreview(JSON.parse(key)).then(
      (read) =>
        current && setPreview({ key, value: read.ok ? read.preview : null }),
      () => current && setPreview({ key, value: null }),
    );
    return () => {
      current = false;
    };
  }, [active, key, request.date]);
  const shown = preview?.key === key ? preview : null;
  return (
    <>
      {shown?.value && (
        <section aria-labelledby="preview-title" className="creation-preview">
          <h2 id="preview-title" className="section-heading">
            Se va a crear
          </h2>
          <ul className="member-list panel creation-rows">
            {previewRows(shown.value, teams).map(([title, detail]) => (
              <li key={title}>
                <span>
                  <strong>{title}</strong>
                  <small>{detail}</small>
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
      {shown && !shown.value && (
        <p className="muted" role="status">
          No pudimos calcular lo que se va a crear. Podés crearla igual.
        </p>
      )}
      <div className="live-actionbar create-bar">
        <Button disabled={pending}>{label}</Button>
      </div>
    </>
  );
}

/**
 * The day already has a meeting: said once, under the date, with the way out
 * (open it, or for a copy move to the next free date). Decided 17/12/2026.
 */
export function SameDayNotice({
  there,
  nextFree,
  onMove,
}: {
  there: DayMeeting[];
  /** The next free day of the same weekday, when the copy can move there. */
  nextFree: string | null;
  onMove: (date: string) => void;
}) {
  if (there.length === 0) return null;
  return (
    <div className="notice same-day" role="status" data-same-day={there.length}>
      {there.map((m) => (
        <p key={m.id}>
          Ese día ya está <strong>«{m.title}»</strong> ({m.startTime},{" "}
          {(STATUS[m.status] ?? m.status).toLowerCase()}).
        </p>
      ))}
      <div className="same-day-actions">
        <Link
          className="button button-outline"
          href={`/cronograma/${there[0].id}`}
        >
          Abrir esa reunión
        </Link>
        {nextFree && (
          <Button
            type="button"
            variant="outline"
            onClick={() => onMove(nextFree)}
          >
            Pasar al {`${nextFree.slice(8, 10)}/${nextFree.slice(5, 7)}`}
          </Button>
        )}
      </div>
    </div>
  );
}
