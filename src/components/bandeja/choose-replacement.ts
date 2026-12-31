"use server";
import { isRedirectError } from "next/dist/client/components/redirect-error";
import { getURLFromRedirectError } from "next/dist/client/components/redirect";
import { staffOutcome } from "@/lib/bandeja-desk";
import { staffPosition } from "@/lib/staffing-actions";

/**
 * The assignment sheet's own action, answered in place: it ends on the
 * meeting's page, and «Bandeja» keeps the person where they are.
 */
export async function chooseReplacement(form: FormData) {
  try {
    return { message: (await staffPosition({ message: "" }, form)).message };
  } catch (error) {
    if (!isRedirectError(error)) throw error;
    const target = getURLFromRedirectError(error);
    if (!target.startsWith("/cronograma/")) throw error;
    return staffOutcome(target);
  }
}
