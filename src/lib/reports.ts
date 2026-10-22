const isoDay = /^\d{4}-\d{2}-\d{2}$/;
// Report period from the query, defaulting to the last 90 days.
export function reportRange(
  query: { desde?: string; hasta?: string },
  now: Date = new Date(),
) {
  const today = now.toISOString().slice(0, 10);
  const ninety = new Date(now.getTime() - 90 * 86400000)
    .toISOString()
    .slice(0, 10);
  return {
    from: query.desde && isoDay.test(query.desde) ? query.desde : ninety,
    to: query.hasta && isoDay.test(query.hasta) ? query.hasta : today,
  };
}
