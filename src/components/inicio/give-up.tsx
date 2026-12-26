"use client";
import { useState } from "react";
import {
  answerQuestion,
  AskButton,
} from "@/components/confirmations/answer-button";
import {
  answerDetail,
  type AnsweredMeeting,
} from "@/components/confirmations/answer-detail";
import type { OwnTurn } from "@/lib/home-turn";

type Rows = NonNullable<OwnTurn["giveUp"]>["rows"];

/**
 * «Ya no puedo» inside the answer form. With one place it only says which one
 * is let go; with several it asks which, all of them ticked to begin with.
 */
export function GiveUp({
  rows,
  meeting,
}: {
  rows: Rows;
  meeting?: AnsweredMeeting;
}) {
  const [kept, setKept] = useState<string[]>([]);
  const leaving = rows.filter((row) => !kept.includes(row.id));
  const several = rows.length > 1;
  return (
    <>
      <input
        type="hidden"
        name="expected"
        value={JSON.stringify(
          leaving.map(({ id, status, respondedAt }) => ({
            id,
            status,
            respondedAt,
          })),
        )}
      />
      <AskButton
        name="status"
        value="unavailable"
        variant="outline"
        question={several ? "¿Qué dejás?" : answerQuestion("unavailable")}
        confirmLabel={several ? "Dejar lo marcado" : undefined}
        blocked={leaving.length === 0 ? "Marcá qué dejás." : undefined}
        // The posts are named below, so the meeting line leaves them out.
        detail={
          <>
            {answerDetail(meeting)}
            {several ? (
              <GiveUpChoice rows={rows} kept={kept} onKeep={setKept} />
            ) : (
              <p>Dejás: {rows[0].label}.</p>
            )}
          </>
        }
      >
        Ya no puedo
      </AskButton>
    </>
  );
}

export function GiveUpChoice({
  rows,
  kept,
  onKeep,
}: {
  rows: Rows;
  kept: string[];
  onKeep: (kept: string[]) => void;
}) {
  return (
    <fieldset className="give-up-choice">
      <legend>Lo que no marques sigue confirmado.</legend>
      {rows.map((row) => (
        <label key={row.id}>
          <input
            type="checkbox"
            checked={!kept.includes(row.id)}
            onChange={(event) =>
              onKeep(
                event.target.checked
                  ? kept.filter((id) => id !== row.id)
                  : [...kept, row.id],
              )
            }
          />
          {row.label}
        </label>
      ))}
    </fieldset>
  );
}
