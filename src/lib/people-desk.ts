import type { Served } from "@/lib/staffing/served";
import type { AnswerStatus } from "@/lib/status-chip";

/** «Personas» on a computer: what the screen says, without the reads. */

/** Dates of one's own, as «Mi servicio» reads them: newest past one first. */
export function ownDates(
  { past, upcoming }: { past: Upcoming[]; upcoming: Upcoming[] },
  day: string,
): PersonDates {
  return {
    times: past.filter((m) => m.date.slice(0, 7) === day.slice(0, 7)).length,
    last: past[0]?.date ?? null,
    upcoming: upcoming
      .slice(0, 4)
      .map(({ id, date, title, status }) => ({ id, date, title, status })),
    partial: false,
  };
}

export type Contact = {
  /** Only for a number stored with its country code. */
  whatsapp: string | null;
  tel: string | null;
  mail: string | null;
};
export type Upcoming = {
  id: string;
  date: string;
  title: string;
  status: AnswerStatus;
};
export type PersonDates = {
  /** Meetings served this month, and the last one of the months read. */
  times: number;
  last: string | null;
  upcoming: Upcoming[];
  /** The person is also in teams whose dates this reader cannot see. */
  partial: boolean;
};
/** «Última vez» by person; "failed" when it could not be read. */
export type LastServed = Record<string, string | null | "failed">;
export type PersonPanel = {
  contact: Contact | null | "failed";
  /** Null: this reader cannot see the assignments. */
  dates: PersonDates | null | "failed";
};

export function contactLinks(
  phone: string | null,
  email: string | null,
): Contact | null {
  const number = (phone ?? "").replace(/[\s().-]/g, "");
  // A national number cannot be completed without guessing the country.
  const international = /^(?:\+|00)([1-9]\d{7,14})$/.exec(number)?.[1];
  const tel = /^\+?\d{6,}$/.test(number) ? `tel:${number}` : null;
  const mail = email
    ? `mailto:${encodeURIComponent(email).replace("%40", "@")}`
    : null;
  if (!tel && !mail) return null;
  return {
    whatsapp: international ? `https://wa.me/${international}` : null,
    tel,
    mail,
  };
}

export function lastServedByPerson(
  served: Map<string, Served>,
  personIds: string[],
): Record<string, string | null> {
  return Object.fromEntries(
    personIds.map((id) => {
      const dates = [...served.values()]
        .map((team) => team.lastServed.get(id))
        .filter((date) => date !== undefined)
        .sort();
      return [id, dates.at(-1) ?? null];
    }),
  );
}

export type DatedMeeting = {
  id: string;
  date: string;
  title: string;
  status: string;
  assignments: { status: string }[];
};
// One row per meeting: what still waits for an answer is said first.
const SHOWN: AnswerStatus[] = ["pending", "unsure", "confirmed", "unavailable"];

export function personDates(
  meetings: DatedMeeting[],
  day: string,
): Omit<PersonDates, "partial"> {
  const open = meetings
    .filter((m) => m.status !== "cancelled")
    .sort((a, b) => a.date.localeCompare(b.date));
  const served = open.filter(
    (m) => m.date < day && m.assignments.some((a) => a.status === "confirmed"),
  );
  return {
    times: served.filter((m) => m.date.slice(0, 7) === day.slice(0, 7)).length,
    last: served.at(-1)?.date ?? null,
    upcoming: open
      .filter((m) => m.date >= day)
      .flatMap((m) => {
        const status = SHOWN.find((s) =>
          m.assignments.some((a) => a.status === s),
        );
        return status
          ? [{ id: m.id, date: m.date, title: m.title, status }]
          : [];
      })
      .slice(0, 4),
  };
}

// The list labels mix functions with «Responsable · Equipo» and «Admin».
const isPermission = (label: string) =>
  label === "Admin" || label.startsWith("Responsable · ");

export const functionNames = (labels: string[]) =>
  labels.filter((label) => !isPermission(label));

export function responsibility(labels: string[]) {
  const led = labels
    .filter((label) => label.startsWith("Responsable · "))
    .map((label) => label.slice("Responsable · ".length));
  return {
    lead: led.length ? `Responsable de ${led.join(" y ")}` : null,
    permissions: [
      ...(labels.includes("Admin") ? ["Admin"] : []),
      ...(led.length ? ["Responsable de equipo"] : []),
    ],
  };
}

export const initialsOf = (name: string) =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((n) => n[0])
    .join("");
