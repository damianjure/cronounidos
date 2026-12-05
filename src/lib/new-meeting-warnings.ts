import { argentinaDate } from "@/lib/schedule-list";

/** Warnings of «Nueva reunión»: shown once, confirmed with «Crear igual». */
export const PAST_DATE_WARNING = "Esa fecha ya pasó.";
export const confirmWarnings = (warnings: string[]) =>
  `${warnings.join(" ")} Marcá «Crear igual» para continuar.`;
export const isPastDate = (date: string, now = new Date()) =>
  date < argentinaDate(now);
