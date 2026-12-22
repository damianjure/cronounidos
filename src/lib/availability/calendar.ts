const monthName = new Intl.DateTimeFormat("es-AR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
/** «Diciembre de 2026»: the one way to write a month with its year. */
export function monthTitle(year: number, month: number) {
  const text = monthName.format(new Date(Date.UTC(year, month - 1, 1)));
  return text.charAt(0).toUpperCase() + text.slice(1);
}
