import { z } from "zod";
import type { SupabaseClient } from "@supabase/supabase-js";

const daysInMonth = (month: number, year: number | null) =>
  month === 2
    ? year === null ||
      (year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0))
      ? 29
      : 28
    : [4, 6, 9, 11].includes(month)
      ? 30
      : 31;

const whole = (min: number, max: number) =>
  z.coerce.number().int().min(min).max(max);

// Day and month are required, the year is optional (S9). The year is the only
// part a person may leave out; an empty year becomes null.
export const birthdayInput = z
  .object({
    day: whole(1, 31),
    month: whole(1, 12),
    year: z.preprocess(
      (v) => (v === "" || v === undefined ? null : v),
      whole(1900, 2100).nullable(),
    ),
  })
  .refine((v) => v.day <= daysInMonth(v.month, v.year), {
    path: ["day"],
    message: "Esa fecha no existe.",
  });
export type Birthday = z.infer<typeof birthdayInput>;

const NOTE_MAX = 280;
/** A form sends line breaks as \r\n; they are stored and compared as \n. */
export const plainBreaks = (value: string) => value.replace(/\r\n?/g, "\n");
export const noteInput = z
  .string()
  .transform((value) => plainBreaks(value).trim())
  .pipe(z.string().max(NOTE_MAX))
  .transform((value) => value || null);

export function formatBirthday(b: Birthday) {
  const dd = String(b.day).padStart(2, "0");
  const mm = String(b.month).padStart(2, "0");
  return b.year === null ? `${dd}/${mm}` : `${dd}/${mm}/${b.year}`;
}

const storedBirthday = z.object({
  day: z.number(),
  month: z.number(),
  year: z.number().nullable(),
});
// What the ficha may show of one person. `null` = nothing loaded.
const sheetSchema = z.object({
  own: z.boolean(),
  note: z.string().nullable(),
  birthday: storedBirthday.nullable(),
  // The database keeps its year for Admin and the person; others get null.
  accountBirthday: storedBirthday.nullable(),
  invitation: z.object({
    account: z.boolean(),
    request: z
      .object({
        status: z.string(),
        sentAt: z.string().nullable(),
        expiresAt: z.string().nullable(),
        manage: z.string().nullable(),
      })
      .nullable(),
    link: z.object({ createdAt: z.string(), expiresAt: z.string() }).nullable(),
  }),
});
type PrivateSheet = z.infer<typeof sheetSchema>;
export type PersonInvitationData = PrivateSheet["invitation"];

export type PersonPrivate = {
  /** The viewer is this person: the note is not for them. */
  own: boolean;
  note: string | null;
  birthday: Birthday | null;
  /** The person typed it in their own account: shown, never written over. */
  birthdayFromAccount: boolean;
  invitation: PersonInvitationData;
};
/**
 * «failed» is not «hidden» (the viewer is not in the audience) nor «no data»:
 * saving an empty note deletes it, so nothing is offered to edit without a
 * read that worked.
 */
export type PersonPrivateRead =
  | { state: "failed" }
  | { state: "hidden" }
  | { state: "ready"; data: PersonPrivate };

/** One birthday out of the two places it can be: the account's wins. */
function effectiveBirthday(
  sheet: Pick<PrivateSheet, "birthday" | "accountBirthday">,
): Pick<PersonPrivate, "birthday" | "birthdayFromAccount"> {
  return sheet.accountBirthday
    ? { birthday: sheet.accountBirthday, birthdayFromAccount: true }
    : { birthday: sheet.birthday, birthdayFromAccount: false };
}

/**
 * Reads through the caller's own client: the database answers `null` to whoever
 * is not Admin, the Coordinador or a Responsable of the person's team.
 */
export async function readPersonPrivate(
  client: SupabaseClient,
  orgId: string,
  personId: string,
): Promise<PersonPrivateRead> {
  try {
    const { data, error } = await client.rpc("person_private_sheet", {
      p_org: orgId,
      p_person: personId,
    });
    if (error) return { state: "failed" };
    if (data === null) return { state: "hidden" };
    const sheet = sheetSchema.safeParse(data);
    if (!sheet.success) return { state: "failed" };
    return {
      state: "ready",
      data: {
        own: sheet.data.own,
        note: sheet.data.own ? null : sheet.data.note,
        ...effectiveBirthday(sheet.data),
        invitation: sheet.data.invitation,
      },
    };
  } catch {
    return { state: "failed" };
  }
}
