"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import {
  creationPreview,
  meetingsOnDay,
  type DayMeeting,
} from "@/app/(interno)/cronograma/nueva/preview-actions";
import { Button } from "@/components/ui/button";
import { previewRows, type CreationPreview } from "@/lib/creation-preview";
import { weekdayDateLabel } from "@/lib/date-label";

const STATUS: Record<string, string> = {
  draft: "Borrador",
  published: "Publicada",
  finished: "Finalizada",
};

/** What the last step shows before creating: what, and what is already there. */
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
  const [day, setDay] = useState<{
    date: string;
    meetings: DayMeeting[];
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
  useEffect(() => {
    if (!active || !request.date) return;
    let current = true;
    const date = request.date;
    meetingsOnDay(date).then(
      (meetings) => current && setDay({ date, meetings }),
      () => current && setDay({ date, meetings: [] }),
    );
    return () => {
      current = false;
    };
  }, [active, request.date]);
  const shown = preview?.key === key ? preview : null;
  const there = day?.date === request.date ? day.meetings : [];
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
      <CreateButtons
        there={there}
        date={request.date}
        pending={pending}
        label={label}
      />
    </>
  );
}

/** «Crear borrador», or the question that replaces it (boceto I). */
export function CreateButtons({
  there,
  date,
  pending,
  label,
}: {
  there: DayMeeting[];
  date: string;
  pending: boolean;
  label: string;
}) {
  if (there.length === 0) return <Button disabled={pending}>{label}</Button>;
  return (
    <section aria-labelledby="same-day-title" className="field same-day">
      <h2 id="same-day-title" className="section-heading">
        {there.length === 1
          ? "Ya hay una ese día"
          : `Ya hay ${there.length} ese día`}
      </h2>
      {/* The first submit button answers «Enter»: it must not create another. */}
      <button type="submit" disabled hidden />
      {there.map((m) => (
        <div className="panel" key={m.id}>
          <strong>{m.title}</strong>
          <p className="muted">
            {weekdayDateLabel(date)} · {m.startTime} ·{" "}
            {STATUS[m.status] ?? m.status}
          </p>
          <Link className="button button-primary" href={`/cronograma/${m.id}`}>
            Abrir esa reunión
          </Link>
        </div>
      ))}
      <Button name="sameDayOk" value="yes" variant="outline" disabled={pending}>
        {pending ? label : "Crear otra"}
      </Button>
    </section>
  );
}
