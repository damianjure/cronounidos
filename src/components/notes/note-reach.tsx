"use client";
import { useEffect, useRef, useState } from "react";
import { REACH_FAILED, reachLines, type NoteGap } from "@/lib/note-reach";

const NOTHING = { meetingId: "", teams: [] as string[], mentions: 0 };

/**
 * Says, inside the «Nueva nota» form and before sending, which chosen teams
 * would not read the note. It reads the form itself: the fields are plain
 * inputs that a saved draft can also fill.
 */
export function NoteReach({
  gaps,
  teams,
}: {
  /** null: it could not be checked. */
  gaps: NoteGap[] | null;
  teams: { id: string; name: string }[];
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [choice, setChoice] = useState(NOTHING);
  useEffect(() => {
    const form = ref.current?.closest("form");
    if (!form) return;
    const read = () => {
      const all = (name: string) =>
        [
          ...form.querySelectorAll<HTMLInputElement>(
            `input[name="${name}"]:checked`,
          ),
        ].map((input) => input.value);
      setChoice({
        meetingId:
          form.querySelector<HTMLSelectElement>('select[name="meetingId"]')
            ?.value ?? "",
        teams: all("team"),
        mentions: all("mention").length,
      });
    };
    // A reset is announced before it happens, and the saved draft is written by
    // the form's own effect, after this one: both are read on the next turn.
    const later = () => setTimeout(read, 0);
    const first = later();
    form.addEventListener("change", read);
    form.addEventListener("reset", later);
    return () => {
      clearTimeout(first);
      form.removeEventListener("change", read);
      form.removeEventListener("reset", later);
    };
  }, []);
  const lines = gaps ? reachLines(gaps, teams, choice) : [];
  const unknown =
    !gaps &&
    !!choice.meetingId &&
    choice.teams.length > 0 &&
    choice.mentions === 0;
  return (
    // No box of its own: with nothing to say it must not open a gap in the form.
    <div ref={ref} role="status" style={{ display: "contents" }}>
      {(lines.length > 0 || unknown) && (
        <div className="stack-compact">
          {lines.map((line) => (
            <span key={line.teamId} className="form-message">
              {line.nobody ? <strong>{line.text}</strong> : line.text}
            </span>
          ))}
          {unknown && <span className="form-message">{REACH_FAILED}</span>}
        </div>
      )}
    </div>
  );
}
