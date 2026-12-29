"use server";
import {
  requestAvailability,
  requestAvailabilityFromBase,
} from "@/app/(interno)/disponibilidad/actions";
import { consultFormation } from "@/app/(interno)/mi-area/equipo/actions";

/**
 * «Días puntuales» is one form: whom it asks decides which of the usual
 * consultations it sends. Each one checks access and says its own result.
 */
export async function askDays(form: FormData) {
  if (form.get("formation")) return consultFormation(form);
  if (form.get("baseId")) return requestAvailabilityFromBase(form);
  return requestAvailability(form);
}
