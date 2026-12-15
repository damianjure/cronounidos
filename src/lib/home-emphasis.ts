// Inicio's emphasis card (visual improvements, option 1): «Tu próxima reunión ·
// en 2 días». Days are counted in the church's time zone, so a meeting
// tomorrow still reads «mañana» late at night.
const TIME_ZONE = "America/Argentina/Buenos_Aires";
const dayFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: TIME_ZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

const dayNumber = (iso: string) =>
  Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);

export function daysUntil(dateIso: string, now: Date) {
  return dayNumber(dateIso) - dayNumber(dayFormatter.format(now));
}

// A meeting still waiting for an answer may not be the nearest one, so its
// title says what is missing instead of «next».
export function emphasisKicker(dateIso: string, now: Date, waiting = false) {
  const days = daysUntil(dateIso, now);
  const when = days <= 0 ? "hoy" : days === 1 ? "mañana" : `en ${days} días`;
  return `${waiting ? "Te falta responder" : "Tu próxima reunión"} · ${when}`;
}

/** «Dom 13/12»: the short day for the card's time line. */
const weekday = new Intl.DateTimeFormat("es-AR", {
  weekday: "short",
  timeZone: "UTC",
});
export function shortDayLabel(dateIso: string) {
  const date = new Date(`${dateIso}T12:00:00Z`);
  if (Number.isNaN(date.getTime())) return dateIso;
  const day = weekday.format(date).replace(".", "");
  const [, month, dayOfMonth] = dateIso.split("-");
  return `${day.charAt(0).toUpperCase()}${day.slice(1)} ${dayOfMonth}/${month}`;
}

/** «Lun 14/12»; with the year («Dom 03/01/2027») when it is not `currentYear`. */
export function shortDayLabelYear(dateIso: string, currentYear: string) {
  const label = shortDayLabel(dateIso);
  const year = dateIso.slice(0, 4);
  return year === currentYear || label === dateIso ? label : `${label}/${year}`;
}
