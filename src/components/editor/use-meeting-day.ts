"use client";
import { useEffect, useState } from "react";
import { worshipDayOffer } from "@/app/(interno)/cronograma/actions";
import {
  meetingsOnDay,
  takenMeetingDates,
  type DayMeeting,
} from "@/app/(interno)/cronograma/nueva/preview-actions";
import { nextFreeDate } from "@/lib/new-meeting";
import type { DayOffer } from "@/lib/worship/day";

/** What the chosen day already has, asked while «Nueva reunión» is filled in. */
export function useMeetingDay({
  copying,
  step,
  values,
}: {
  copying: boolean;
  step: "source" | "when" | "teams";
  values: Record<string, string>;
}) {
  // Alabanza (S7): lo que ya hay ese día se resuelve con la fecha que el
  // formulario ya tiene, sin que haya que buscarlo: el borrador de Alabanza que
  // Música dejó (para retomarlo) o el programa ya armado.
  const [dayOffer, setDayOffer] = useState<DayOffer | null>(null);
  useEffect(() => {
    let current = true;
    if (!values.date || copying) {
      // Sin fecha no hay día que ofrecer: se limpia en el mismo ciclo que la
      // lectura, no en el cuerpo del efecto.
      void Promise.resolve().then(() => current && setDayOffer(null));
    } else {
      worshipDayOffer(values.date, values.meetingTypeId || null).then(
        (result) => current && setDayOffer(result.ok ? result.offer : null),
        () => current && setDayOffer(null),
      );
    }
    return () => {
      current = false;
    };
  }, [values.date, values.meetingTypeId, copying]);
  // What the chosen day already has, said once under the date. For a copy it
  // also looks for the next free day of the same weekday (decided 17/12/2026).
  const [sameDay, setSameDay] = useState<{
    date: string;
    meetings: DayMeeting[];
  } | null>(null);
  const [freeDay, setFreeDay] = useState<{
    date: string;
    value: string | null;
  } | null>(null);
  const dayDate = step === "source" ? "" : values.date;
  useEffect(() => {
    if (!dayDate) return;
    let current = true;
    meetingsOnDay(dayDate).then(
      (meetings) => current && setSameDay({ date: dayDate, meetings }),
      () => current && setSameDay({ date: dayDate, meetings: [] }),
    );
    return () => {
      current = false;
    };
  }, [dayDate]);
  const there = sameDay?.date === values.date ? sameDay.meetings : [];
  const busyCopy = copying && there.length > 0;
  useEffect(() => {
    if (!busyCopy || !dayDate) return;
    let current = true;
    takenMeetingDates(dayDate).then(
      (taken) =>
        current &&
        setFreeDay({
          date: dayDate,
          value: taken ? nextFreeDate(dayDate, taken) : null,
        }),
      () => current && setFreeDay({ date: dayDate, value: null }),
    );
    return () => {
      current = false;
    };
  }, [busyCopy, dayDate]);
  const nextFree =
    busyCopy && freeDay?.date === values.date ? freeDay.value : null;
  // The day offer already names its meeting: it is not said twice.
  const otherThere = there.filter((m) => m.id !== dayOffer?.meetingId);
  return { dayOffer, nextFree, otherThere, there };
}
