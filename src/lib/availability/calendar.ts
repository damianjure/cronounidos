const monthName = new Intl.DateTimeFormat("es-AR", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});
export function monthTitle(year: number, month: number) {
  const text = monthName.format(new Date(Date.UTC(year, month - 1, 1)));
  const plain = text.replace(" de ", " ");
  return plain.charAt(0).toUpperCase() + plain.slice(1);
}
