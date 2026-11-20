// The meeting /confirmaciones opens on when the url names none: the first one
// from today on, or the most recent past one when nothing is ahead. The list
// arrives ordered by date, so its first item is the oldest (F2-16). `today` is
// a YYYY-MM-DD date in the organisation's zone; ISO dates compare as strings.
export function defaultConfirmationMeeting<T extends { date: string }>(
  meetings: readonly T[],
  today: string,
): T | undefined {
  return meetings.find((m) => m.date >= today) ?? meetings[meetings.length - 1];
}
