import { z } from "zod";
import { optionalPhone } from "./contact-input";

// What an account tells the app about itself on first entry. The sign-in
// (Google or email) only prefills it; the person confirms before saving.
const name = z.string().trim().min(1).max(60);
// <input type="date"> sends YYYY-MM-DD, or "" when empty.
const birthDate = z
  .string()
  .trim()
  .transform((v) => v || null)
  .pipe(
    z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/)
      .refine((v) => {
        const d = new Date(`${v}T00:00:00Z`);
        return (
          !Number.isNaN(d.getTime()) &&
          d.toISOString().slice(0, 10) === v &&
          v >= "1900-01-01" &&
          d.getTime() <= Date.now()
        );
      })
      .nullable(),
  );
export const profileInput = z.object({
  firstName: name,
  lastName: name,
  phone: optionalPhone,
  birthDate,
});

const PLACEHOLDER_NAME = "Nueva cuenta";

export type ProfileRow = {
  display_name?: string | null;
  first_name?: string | null;
  last_name?: string | null;
  phone?: string | null;
  birth_date?: string | null;
  profile_completed_at?: string | null;
};

// A display name is one string; without a surname column filled in by the
// provider the last word is the surname. It is only a guess for the form.
export function splitName(display: string | null | undefined) {
  const parts = (display ?? "").trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0 || display?.trim() === PLACEHOLDER_NAME)
    return { first: "", last: "" };
  if (parts.length === 1) return { first: parts[0], last: "" };
  return { first: parts.slice(0, -1).join(" "), last: parts.at(-1) ?? "" };
}

export type ProfileFieldKey = "firstName" | "lastName" | "phone" | "birthDate";
export type ProfilePrefill = {
  values: Record<ProfileFieldKey, string>;
  // Fields the provider supplied (shown with a «tomado de Google» note).
  fromProvider: ProfileFieldKey[];
  // Required identity fields first, then optional contact details.
  order: ProfileFieldKey[];
};

export function profilePrefill(
  row: ProfileRow | null,
  provider: string | null | undefined,
  // The directory record the account is linked to, when it already has one.
  record?: { first_name: string; last_name: string } | null,
): ProfilePrefill {
  const guess = splitName(row?.display_name);
  const values: Record<ProfileFieldKey, string> = {
    firstName: row?.first_name ?? record?.first_name ?? guess.first,
    lastName: row?.last_name ?? record?.last_name ?? guess.last,
    phone: row?.phone ?? "",
    birthDate: row?.birth_date ?? "",
  };
  const fromProvider: ProfileFieldKey[] =
    provider === "google"
      ? (["firstName", "lastName"] as const).filter(
          (k) =>
            !!(k === "firstName" ? row?.first_name : row?.last_name) &&
            !row?.profile_completed_at,
        )
      : [];
  const keys: ProfileFieldKey[] = [
    "firstName",
    "lastName",
    "phone",
    "birthDate",
  ];
  return {
    values,
    fromProvider,
    order: keys,
  };
}

// null = unknown (migration not applied or read failed): the caller must not
// block anyone, because this is a convenience and not an access control.
export function profileCompletion(row: ProfileRow | null | undefined) {
  if (!row || row.profile_completed_at === undefined) return null;
  return row.profile_completed_at !== null;
}

const MONTHS = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
];
// «14 de marzo de 1990» from the YYYY-MM-DD a date column returns; no timezone
// maths, so the day never shifts.
export function birthdayLabel(value: string) {
  const [y, m, d] = value.split("-").map(Number);
  return m >= 1 && m <= 12 && d >= 1 && y
    ? `${d} de ${MONTHS[m - 1]} de ${y}`
    : value;
}
