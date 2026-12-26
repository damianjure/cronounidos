/**
 * «Publicada» and its exceptions look the same on every screen of a meeting.
 * Kept apart from the meeting heading so client components (the editor) can
 * use it without pulling the server-only meeting loader into the browser.
 */
export function MeetingStatePill({
  tone,
  label,
}: {
  tone: "ok" | "neutral" | "bad" | "warn";
  label: string;
}) {
  return (
    <span className="st" data-tone={tone}>
      {label}
    </span>
  );
}
